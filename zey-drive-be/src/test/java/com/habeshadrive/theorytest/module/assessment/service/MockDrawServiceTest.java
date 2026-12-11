package com.habeshadrive.theorytest.module.assessment.service;

import com.habeshadrive.theorytest.module.assessment.service.MockDrawService.BankQuestion;
import com.habeshadrive.theorytest.module.assessment.service.MockDrawService.DrawResult;
import com.habeshadrive.theorytest.module.assessment.service.MockDrawService.TopicInfo;
import org.junit.jupiter.api.Test;

import java.util.*;
import java.util.stream.Collectors;
import java.util.stream.LongStream;

import static org.assertj.core.api.Assertions.assertThat;

class MockDrawServiceTest {

    private final MockDrawService service = new MockDrawService();

    private static final List<TopicInfo> TOPICS = List.of(new TopicInfo(1, 10), new TopicInfo(2, 20), new TopicInfo(3, 30));

    /** n questions for a topic, ids topic*1000 + 1..n, 4 options each. */
    private static List<BankQuestion> bank(long topic, int n) {
        return LongStream.rangeClosed(1, n).mapToObj(i -> {
            long id = topic * 1000 + i;
            return new BankQuestion(id, topic, "SINGLE_CHOICE", true, List.of(id * 10 + 1, id * 10 + 2, id * 10 + 3, id * 10 + 4));
        }).toList();
    }

    private static Map<Long, Integer> available(int a, int b, int c) {
        Map<Long, Integer> m = new HashMap<>();
        m.put(1L, a);
        m.put(2L, b);
        m.put(3L, c);
        return m;
    }

    @Test
    void quotasFollowWeightsExactly() {
        Map<Long, Integer> q = MockDrawService.quotas(50, Map.of(1L, 50, 2L, 30, 3L, 20), available(100, 100, 100), TOPICS);
        assertThat(q).containsExactly(Map.entry(1L, 25), Map.entry(2L, 15), Map.entry(3L, 10));
    }

    @Test
    void remainderGoesToLargestFractionThenTopicSort() {
        // 10 * 1/3 each = 3.33: one left over, equal fractions -> lowest sort order (topic 1)
        Map<Long, Integer> q = MockDrawService.quotas(10, Map.of(1L, 1, 2L, 1, 3L, 1), available(50, 50, 50), TOPICS);
        assertThat(q).containsEntry(1L, 4).containsEntry(2L, 3).containsEntry(3L, 3);

        // tie on fraction resolved by sort order, not id: topic 3 sorts first here
        List<TopicInfo> reversed = List.of(new TopicInfo(1, 30), new TopicInfo(2, 20), new TopicInfo(3, 10));
        q = MockDrawService.quotas(10, Map.of(1L, 1, 2L, 1, 3L, 1), available(50, 50, 50), reversed);
        assertThat(q).containsEntry(3L, 4).containsEntry(1L, 3).containsEntry(2L, 3);

        // largest fraction wins: 7 * {5,3,2}/10 = 3.5, 2.1, 1.4 -> floors 3,2,1 (6); remainder to topic 1 (0.5)
        q = MockDrawService.quotas(7, Map.of(1L, 5, 2L, 3, 3L, 2), available(50, 50, 50), TOPICS);
        assertThat(q).containsEntry(1L, 4).containsEntry(2L, 2).containsEntry(3L, 1);
        // 9 * {5,3,2}/10 = 4.5, 2.7, 1.8 -> floors 4,2,1 (7); remainders .7 (t2), .8 (t3) get the two extra
        q = MockDrawService.quotas(9, Map.of(1L, 5, 2L, 3, 3L, 2), available(50, 50, 50), TOPICS);
        assertThat(q).containsEntry(1L, 4).containsEntry(2L, 3).containsEntry(3L, 2);
    }

    @Test
    void quotasSumToTotalAndZeroWeightGetsNothing() {
        Map<Long, Integer> q = MockDrawService.quotas(50, Map.of(1L, 3, 2L, 0, 3L, 7), available(100, 100, 100), TOPICS);
        assertThat(q.get(2L)).isZero();
        assertThat(q.values().stream().mapToInt(Integer::intValue).sum()).isEqualTo(50);
    }

    @Test
    void shortfallIsRedistributedToTopicsWithSpareQuestions() {
        // topic 1 wants 25 but only has 5; the 20 missing go to the others
        Map<Long, Integer> q = MockDrawService.quotas(50, Map.of(1L, 50, 2L, 30, 3L, 20), available(5, 100, 100), TOPICS);
        assertThat(q.get(1L)).isEqualTo(5);
        assertThat(q.values().stream().mapToInt(Integer::intValue).sum()).isEqualTo(50);
        assertThat(q.get(2L) + q.get(3L)).isEqualTo(45);
    }

    @Test
    void smallBankGivesEverythingItHas() {
        Map<Long, Integer> q = MockDrawService.quotas(50, Map.of(1L, 1, 2L, 1, 3L, 1), available(4, 5, 6), TOPICS);
        assertThat(q).containsEntry(1L, 4).containsEntry(2L, 5).containsEntry(3L, 6);
    }

    @Test
    void emptyWeightsWeighByBankSize() {
        Map<Long, Integer> q = MockDrawService.quotas(10, Map.of(), available(10, 30, 60), TOPICS);
        assertThat(q).containsEntry(1L, 1).containsEntry(2L, 3).containsEntry(3L, 6);
        // a non-empty map with no positive weight: everything is shortfall, round-robin in topic order
        q = MockDrawService.quotas(10, Map.of(1L, 0, 2L, 0), available(10, 30, 60), TOPICS);
        assertThat(q).containsEntry(1L, 4).containsEntry(2L, 3).containsEntry(3L, 3);
    }

    @Test
    void weightedTopicWithoutQuestionsPassesItsShareOn() {
        Map<Long, Integer> available = new HashMap<>(Map.of(1L, 40, 2L, 40));
        Map<Long, Integer> q = MockDrawService.quotas(20, Map.of(1L, 1, 2L, 1, 3L, 2), available, TOPICS);
        assertThat(q.get(3L)).isZero();
        assertThat(q.get(1L) + q.get(2L)).isEqualTo(20);
    }

    // ---- parity with zey-drive-mobile/src/__tests__/mockDraw.test.ts (computeQuotas)

    @Test
    void parityExplicitWeightsFloor() {
        assertThat(MockDrawService.quotas(50, Map.of(1L, 40, 2L, 10), available(100, 100, 100), TOPICS))
                .containsEntry(1L, 40).containsEntry(2L, 10).containsEntry(3L, 0);
    }

    @Test
    void parityWeightsByCount() {
        assertThat(MockDrawService.quotas(10, Map.of(), available(30, 10, 10), TOPICS))
                .containsEntry(1L, 6).containsEntry(2L, 2).containsEntry(3L, 2);
    }

    @Test
    void parityRemainderByFraction() {
        assertThat(MockDrawService.quotas(10, Map.of(1L, 1, 2L, 2, 3L, 4), available(20, 20, 20), TOPICS))
                .containsEntry(1L, 1).containsEntry(2L, 3).containsEntry(3L, 6);
        List<TopicInfo> reordered = List.of(new TopicInfo(1, 30), new TopicInfo(2, 10), new TopicInfo(3, 20));
        assertThat(MockDrawService.quotas(10, Map.of(), available(20, 20, 20), reordered))
                .containsEntry(1L, 3).containsEntry(2L, 4).containsEntry(3L, 3);
    }

    @Test
    void parityShortfallRoundRobin() {
        assertThat(MockDrawService.quotas(10, Map.of(1L, 1, 2L, 1, 3L, 1), available(1, 20, 20), TOPICS))
                .containsEntry(1L, 1).containsEntry(2L, 5).containsEntry(3L, 4);
    }

    @Test
    void parityZeroWeightTopicsLast() {
        assertThat(MockDrawService.quotas(10, Map.of(1L, 1, 2L, 1), available(3, 2, 50), TOPICS))
                .containsEntry(1L, 3).containsEntry(2L, 2).containsEntry(3L, 5);
    }

    @Test
    void parityShrinksAndEmpty() {
        Map<Long, Integer> avail = new HashMap<>(Map.of(1L, 3, 2L, 2));
        assertThat(MockDrawService.quotas(50, Map.of(), avail, TOPICS)).containsEntry(1L, 3).containsEntry(2L, 2).containsEntry(3L, 0);
        assertThat(MockDrawService.quotas(10, Map.of(), new HashMap<>(), TOPICS).values().stream().mapToInt(Integer::intValue).sum()).isZero();
    }

    @Test
    void scaledPassMark() {
        assertThat(MockDrawService.scaledPassMark(37, 50, 50)).isEqualTo(37);
        assertThat(MockDrawService.scaledPassMark(37, 50, 12)).isEqualTo(9); // ceil(8.88)
        assertThat(MockDrawService.scaledPassMark(37, 50, 1)).isEqualTo(1);
    }

    @Test
    void drawReturnsDistinctQuestionsPerQuota() {
        List<BankQuestion> bank = new ArrayList<>();
        bank.addAll(bank(1, 30));
        bank.addAll(bank(2, 30));
        bank.addAll(bank(3, 30));
        DrawResult r = service.draw(30, Map.of(1L, 50, 2L, 30, 3L, 20), bank, TOPICS, Set.of(), new Random(42));
        assertThat(r.questionIds()).hasSize(30).doesNotHaveDuplicates();
        Map<Long, Long> perTopic = r.questionIds().stream().collect(Collectors.groupingBy(id -> id / 1000, Collectors.counting()));
        assertThat(perTopic).containsEntry(1L, 15L).containsEntry(2L, 9L).containsEntry(3L, 6L);
        assertThat(r.optionOrder().keySet()).containsExactlyInAnyOrderElementsOf(r.questionIds());
    }

    @Test
    void drawIsDeterministicForASeed() {
        List<BankQuestion> bank = new ArrayList<>(bank(1, 20));
        bank.addAll(bank(2, 20));
        DrawResult a = service.draw(10, Map.of(), bank, TOPICS, Set.of(), new Random(7));
        DrawResult b = service.draw(10, Map.of(), bank, TOPICS, Set.of(), new Random(7));
        assertThat(a.questionIds()).isEqualTo(b.questionIds());
        assertThat(a.optionOrder()).isEqualTo(b.optionOrder());
    }

    @Test
    void recentQuestionsAreAvoidedWhileFreshOnesRemain() {
        List<BankQuestion> bank = bank(1, 10);
        Set<Long> recent = LongStream.rangeClosed(1001, 1005).boxed().collect(Collectors.toSet());
        for (int seed = 0; seed < 20; seed++) {
            DrawResult r = service.draw(5, Map.of(), bank, TOPICS, recent, new Random(seed));
            assertThat(r.questionIds()).doesNotContainAnyElementsOf(recent);
        }
        // more needed than fresh: all fresh plus some recent
        DrawResult r = service.draw(8, Map.of(), bank, TOPICS, recent, new Random(1));
        assertThat(r.questionIds()).hasSize(8).containsAll(LongStream.rangeClosed(1006, 1010).boxed().toList());
    }

    @Test
    void optionsShuffledOnlyWhenAllowed() {
        BankQuestion tf = new BankQuestion(1, 1, "TRUE_FALSE", true, List.of(11L, 12L));
        BankQuestion fixed = new BankQuestion(2, 1, "SINGLE_CHOICE", false, List.of(21L, 22L, 23L, 24L));
        List<BankQuestion> shuffleable = LongStream.rangeClosed(3, 40)
                .mapToObj(i -> new BankQuestion(i, 1, "SINGLE_CHOICE", true, List.of(i * 10 + 1, i * 10 + 2, i * 10 + 3, i * 10 + 4)))
                .toList();
        List<BankQuestion> bank = new ArrayList<>(List.of(tf, fixed));
        bank.addAll(shuffleable);
        DrawResult r = service.draw(bank.size(), Map.of(), bank, TOPICS, Set.of(), new Random(3));
        assertThat(r.optionOrder().get(1L)).containsExactly(11L, 12L);
        assertThat(r.optionOrder().get(2L)).containsExactly(21L, 22L, 23L, 24L);
        boolean anyMoved = shuffleable.stream().anyMatch(q -> !r.optionOrder().get(q.id()).equals(q.optionIds()));
        assertThat(anyMoved).isTrue();
        shuffleable.forEach(q -> assertThat(r.optionOrder().get(q.id())).containsExactlyInAnyOrderElementsOf(q.optionIds()));
    }

    @Test
    void fisherYatesMatchesTheDocumentedLoop() {
        List<Integer> list = new ArrayList<>(List.of(1, 2, 3, 4, 5));
        MockDrawService.shuffle(list, new Random(99));
        List<Integer> expected = new ArrayList<>(List.of(1, 2, 3, 4, 5));
        Random r = new Random(99);
        for (int i = expected.size() - 1; i > 0; i--) {
            Collections.swap(expected, i, r.nextInt(i + 1));
        }
        assertThat(list).isEqualTo(expected);
    }
}
