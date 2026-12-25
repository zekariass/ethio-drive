package com.habeshadrive.theorytest.module.content.service;

import com.habeshadrive.theorytest.module.content.service.LessonNumbers.Lesson;
import com.habeshadrive.theorytest.module.content.service.LessonNumbers.Row;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

/** The same outline and expected numbers as the app's test (zey-drive-mobile lessonNumbers.test.ts). */
class LessonNumbersTest {

    private static Row row(long id, long book, Long parent, String number, int sort) {
        return new Row(id, book, parent, number, sort, String.valueOf(book));
    }

    @Test
    void hidesTheSourceNoteOfExplanations() {
        assertEquals("ያመለክታል።", LessonNumbers.withoutSourceNote("ያመለክታል። (📖 1.1.2.3)"));
        assertEquals("30 ኪ.ሜ (በከተማ) ነው።", LessonNumbers.withoutSourceNote("30 ኪ.ሜ (በከተማ) ነው።"));
        assertNull(LessonNumbers.withoutSourceNote(null));
    }

    @Test
    void countsReadingOrderPerChapter() {
        Map<Long, Lesson> n = LessonNumbers.number(List.of(
                row(1, 1, null, "1.2", 20), row(2, 1, null, "1.1", 10),
                row(3, 1, 2L, "1.1.10", 10), row(4, 1, 2L, "1.1.9", 10), row(5, 1, 4L, "1.1.9.1", 10),
                row(6, 1, 99L, "1.0.1", 5), // its parent is not live
                row(7, 2, null, "2.0", 10), row(8, 2, null, "2.1", 20)));

        assertEquals(1, n.get(2L).lesson());
        assertEquals(2, n.get(4L).lesson());
        assertEquals(3, n.get(5L).lesson());
        assertEquals(4, n.get(3L).lesson());
        assertEquals(5, n.get(1L).lesson());
        assertEquals(6, n.get(6L).lesson());
        assertEquals(1, n.get(7L).lesson());
        assertEquals(2, n.get(8L).lesson());
        assertEquals("2", n.get(8L).bookNumber());
    }
}
