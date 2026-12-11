package com.habeshadrive.theorytest.module.assessment.service;

import org.springframework.stereotype.Service;

import java.util.*;

/**
 * The mock-test random draw of CONTRACT §5, a line-by-line port of the mobile reference
 * {@code zey-drive-mobile/src/offline/mockDraw.ts} (keep both in step). Pure and deterministic for a given
 * {@link Random}.
 *
 * <ol>
 *   <li>Topic order = level-1 topic sort ascending, then id (topics unknown to {@code topics} last, by id).</li>
 *   <li>Weights: with a non-empty {@code topicWeights} map, each topic's weight is its entry (missing or ≤ 0 = 0);
 *       with an empty/null map, each topic weighs its number of eligible questions.</li>
 *   <li>target = min(total, bank size). Quotas {@code floor(target * w / Σw)} (IEEE doubles, as in JS); the
 *       remainder goes one each, round-robin, to weighted topics by largest fractional part
 *       ({@code exact - floor(exact)}), ties by topic order.</li>
 *   <li>Cap at availability. The shortfall (all of target when Σw = 0) is handed out one question at a time,
 *       round-robin: first over weighted topics (fraction desc, then topic order), then over weight-0 topics in
 *       topic order.</li>
 *   <li>Per topic, by topic id ascending: Fisher–Yates over its questions sorted by id; non-recent first, then
 *       recent; take the quota. Then Fisher–Yates over the combined list; options shuffled per question unless
 *       {@code shuffleOptions} is false or the type is TRUE_FALSE.</li>
 * </ol>
 * Fisher–Yates: {@code for i = n-1 down to 1: j = random.nextInt(i + 1); swap(i, j)}.
 */
@Service
public class MockDrawService {

    public static final String TRUE_FALSE = "TRUE_FALSE";

    /** A bank question: its level-1 topic and its option ids in position order. */
    public record BankQuestion(long id, long level1TopicId, String type, boolean shuffleOptions, List<Long> optionIds) {
    }

    /** A level-1 topic and its sort order (tie-breaker). */
    public record TopicInfo(long id, int sortOrder) {
    }

    public record DrawResult(List<Long> questionIds, Map<Long, List<Long>> optionOrder, Map<Long, Integer> quotas) {
    }

    public DrawResult draw(int total, Map<Long, Integer> topicWeights, List<BankQuestion> bank,
                           List<TopicInfo> topics, Set<Long> recentIds, Random random) {
        Map<Long, List<BankQuestion>> byTopic = new TreeMap<>();
        for (BankQuestion q : bank) {
            byTopic.computeIfAbsent(q.level1TopicId(), k -> new ArrayList<>()).add(q);
        }
        Map<Long, Integer> available = new HashMap<>();
        byTopic.forEach((t, l) -> available.put(t, l.size()));

        Map<Long, Integer> quotas = quotas(total, topicWeights, available, topics);

        List<BankQuestion> chosen = new ArrayList<>();
        for (Long topicId : new TreeSet<>(quotas.keySet())) {
            int quota = quotas.get(topicId);
            if (quota <= 0) {
                continue;
            }
            List<BankQuestion> pool = new ArrayList<>(byTopic.getOrDefault(topicId, List.of()));
            pool.sort(Comparator.comparingLong(BankQuestion::id));
            shuffle(pool, random);
            List<BankQuestion> fresh = new ArrayList<>();
            List<BankQuestion> recent = new ArrayList<>();
            for (BankQuestion q : pool) {
                (recentIds != null && recentIds.contains(q.id()) ? recent : fresh).add(q);
            }
            fresh.addAll(recent);
            chosen.addAll(fresh.subList(0, Math.min(quota, fresh.size())));
        }
        shuffle(chosen, random);

        List<Long> ids = new ArrayList<>();
        Map<Long, List<Long>> optionOrder = new LinkedHashMap<>();
        for (BankQuestion q : chosen) {
            ids.add(q.id());
            List<Long> opts = new ArrayList<>(q.optionIds());
            if (q.shuffleOptions() && !TRUE_FALSE.equals(q.type())) {
                shuffle(opts, random);
            }
            optionOrder.put(q.id(), opts);
        }
        return new DrawResult(ids, optionOrder, quotas);
    }

    private static final class Slot {
        final long id;
        final int order;
        final double weight;
        final int available;
        double exact;
        int quota;

        Slot(long id, int order, double weight, int available) {
            this.id = id;
            this.order = order;
            this.weight = weight;
            this.available = available;
        }

        double fraction() {
            return exact - Math.floor(exact);
        }
    }

    /**
     * Quota per level-1 topic, in topic order (sort order, then id). Topics without eligible questions get 0.
     *
     * @param topicWeights {topicId: weight}; empty or null = weight by available count
     * @param available    {topicId: eligible question count}
     */
    public static Map<Long, Integer> quotas(int total, Map<Long, Integer> topicWeights, Map<Long, Integer> available,
                                            List<TopicInfo> topics) {
        Map<Long, Integer> sort = new HashMap<>();
        for (TopicInfo t : topics) {
            sort.put(t.id(), t.sortOrder());
        }
        Set<Long> all = new HashSet<>(sort.keySet());
        all.addAll(available.keySet());
        List<Long> ordered = new ArrayList<>(all);
        ordered.sort((a, b) -> {
            Integer sa = sort.get(a), sb = sort.get(b);
            if (sa != null && sb != null) {
                return sa.equals(sb) ? Long.compare(a, b) : Integer.compare(sa, sb);
            }
            if (sa != null) {
                return -1;
            }
            if (sb != null) {
                return 1;
            }
            return Long.compare(a, b);
        });

        boolean explicit = topicWeights != null && !topicWeights.isEmpty();
        List<Slot> slots = new ArrayList<>();
        int bankSize = 0;
        for (int i = 0; i < ordered.size(); i++) {
            long id = ordered.get(i);
            int avail = available.getOrDefault(id, 0);
            bankSize += avail;
            double raw = explicit ? (topicWeights.get(id) == null ? 0 : topicWeights.get(id)) : avail;
            slots.add(new Slot(id, i, raw > 0 ? raw : 0, avail));
        }
        int target = Math.max(0, Math.min(total, bankSize));
        double sumW = 0;
        for (Slot s : slots) {
            sumW += s.weight;
        }

        if (sumW > 0) {
            int handed = 0;
            for (Slot s : slots) {
                s.exact = (target * s.weight) / sumW;
                s.quota = (int) Math.floor(s.exact);
                handed += s.quota;
            }
            List<Slot> byFraction = slots.stream().filter(s -> s.weight > 0)
                    .sorted(MockDrawService::byFractionThenOrder).toList();
            int remainder = target - handed;
            for (int i = 0; remainder > 0 && !byFraction.isEmpty(); i = (i + 1) % byFraction.size()) {
                byFraction.get(i).quota++;
                remainder--;
            }
        }

        int shortfall = 0;
        for (Slot s : slots) {
            if (s.quota > s.available) {
                shortfall += s.quota - s.available;
                s.quota = s.available;
            }
        }
        if (sumW == 0) {
            shortfall = target;
        }
        List<List<Slot>> groups = List.of(
                slots.stream().filter(s -> s.weight > 0).sorted(MockDrawService::byFractionThenOrder).toList(),
                slots.stream().filter(s -> s.weight <= 0).sorted(Comparator.comparingInt(s -> s.order)).toList());
        for (List<Slot> group : groups) {
            while (shortfall > 0) {
                boolean gave = false;
                for (Slot s : group) {
                    if (shortfall == 0) {
                        break;
                    }
                    if (s.quota < s.available) {
                        s.quota++;
                        shortfall--;
                        gave = true;
                    }
                }
                if (!gave) {
                    break;
                }
            }
        }

        Map<Long, Integer> out = new LinkedHashMap<>();
        for (Slot s : slots) {
            out.put(s.id, s.quota);
        }
        return out;
    }

    private static int byFractionThenOrder(Slot a, Slot b) {
        int c = Double.compare(b.fraction(), a.fraction());
        return c != 0 ? c : Integer.compare(a.order, b.order);
    }

    /** Pass mark for a test shorter than its config (small bank): ceil(passMark × drawn / total), within 1..drawn. */
    public static int scaledPassMark(int passMark, int configTotal, int drawn) {
        if (drawn <= 0) {
            return 0;
        }
        int p = drawn == configTotal || configTotal <= 0 ? passMark : (int) Math.ceil((double) passMark * drawn / configTotal);
        return Math.max(1, Math.min(p, drawn));
    }

    /** Fisher–Yates, in place. */
    public static <T> void shuffle(List<T> list, Random random) {
        for (int i = list.size() - 1; i > 0; i--) {
            int j = random.nextInt(i + 1);
            T tmp = list.get(i);
            list.set(i, list.get(j));
            list.set(j, tmp);
        }
    }
}
