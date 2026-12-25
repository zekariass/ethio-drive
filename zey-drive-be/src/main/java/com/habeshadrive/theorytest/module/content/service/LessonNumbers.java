package com.habeshadrive.theorytest.module.content.service;

import com.habeshadrive.theorytest.module.content.domain.BookSection;
import com.habeshadrive.theorytest.module.content.dto.PublicContentDtos.LessonRef;
import com.habeshadrive.theorytest.module.content.repository.BookSectionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.regex.Pattern;

/**
 * The section numbers learners see: "Chapter 1 · Lesson 5" (CONTRACT §3.3). A lesson number is the section's place in
 * its chapter's reading order, counted over every live section, so it is the same for every licence category.
 * {@code BookSection.number} ("1.1.2.3") stays the internal key and is not shown.
 *
 * <p>The app computes the same numbers from its content pack
 * ({@code zey-drive-mobile/src/offline/pack/importPack.ts}, computeSectionOrder): keep both in step.
 */
@Component
@RequiredArgsConstructor
public class LessonNumbers {

    /** A live section as the numbering needs it. */
    public record Row(Long id, Long bookId, Long parentId, String number, int sort, String bookNumber) {
    }

    /** A section's lesson number and its chapter. */
    public record Lesson(Long sectionId, Long bookId, String bookNumber, int lesson) {
    }

    private static final Pattern SOURCE_NOTE = Pattern.compile("\\s*\\(📖[^)]*\\)\\s*$");

    private final BookSectionRepository sectionRepository;

    /** Lesson numbers of all live sections, by section id. */
    public Map<Long, Lesson> all() {
        return number(sectionRepository.findLiveOutline().stream()
                .map(r -> new Row((Long) r[0], (Long) r[1], (Long) r[2], (String) r[3], ((Number) r[4]).intValue(), (String) r[5]))
                .toList());
    }

    /** Chapter and lesson of the given sections in reading order; sections that are not live are left out. */
    public static List<LessonRef> refs(Collection<BookSection> sections, Map<Long, Lesson> lessons) {
        return sections.stream().map(s -> lessons.get(s.getId())).filter(Objects::nonNull)
                .sorted(Comparator.comparing((Lesson l) -> PublicContentService.numberKey(l.bookNumber())).thenComparing(Lesson::lesson))
                .map(l -> new LessonRef(l.sectionId(), l.bookNumber(), l.lesson())).toList();
    }

    /**
     * An explanation without the source note at its end ("(📖 1.1.1)"). The note is for editors; learners get a link to
     * the lesson instead.
     */
    public static String withoutSourceNote(String explanation) {
        return explanation == null ? null : SOURCE_NOTE.matcher(explanation).replaceFirst("");
    }

    /** Depth-first per chapter, siblings by sort then number; sections whose parent is not live come last. */
    static Map<Long, Lesson> number(List<Row> rows) {
        Comparator<Row> byNumber = Comparator.comparing(r -> PublicContentService.numberKey(r.number()));
        Map<Long, Map<Long, List<Row>>> books = new HashMap<>();
        rows.stream().sorted(Comparator.comparingInt(Row::sort).thenComparing(byNumber))
                .forEach(r -> books.computeIfAbsent(r.bookId(), k -> new HashMap<>())
                        .computeIfAbsent(r.parentId() == null ? 0L : r.parentId(), k -> new ArrayList<>()).add(r));
        Map<Long, Lesson> out = new HashMap<>();
        Map<Long, Integer> last = new HashMap<>();
        books.forEach((bookId, byParent) -> walk(0L, byParent, out, last));
        rows.stream().sorted(byNumber).filter(r -> !out.containsKey(r.id())).forEach(r -> add(r, out, last));
        return out;
    }

    private static void walk(Long parent, Map<Long, List<Row>> byParent, Map<Long, Lesson> out, Map<Long, Integer> last) {
        for (Row r : byParent.getOrDefault(parent, List.of())) {
            add(r, out, last);
            walk(r.id(), byParent, out, last);
        }
    }

    private static void add(Row r, Map<Long, Lesson> out, Map<Long, Integer> last) {
        out.put(r.id(), new Lesson(r.id(), r.bookId(), r.bookNumber(), last.merge(r.bookId(), 1, Integer::sum)));
    }
}
