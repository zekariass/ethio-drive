package com.habeshadrive.theorytest.module.content.repository;

import com.habeshadrive.theorytest.module.content.domain.Question;
import com.habeshadrive.theorytest.module.content.domain.QuestionTranslation;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;

/** Criteria predicate: question text (any language) contains the search text, case-insensitive. */
public final class QuestionTextSearch {

    private QuestionTextSearch() {
    }

    public static Predicate textContains(Root<Question> root, CriteriaQuery<?> query, CriteriaBuilder cb, String text) {
        Subquery<Long> sq = query.subquery(Long.class);
        Root<QuestionTranslation> t = sq.from(QuestionTranslation.class);
        sq.select(t.get("id")).where(
                cb.equal(t.get("question"), root),
                cb.like(cb.lower(t.get("questionText")), "%" + text.trim().toLowerCase() + "%"));
        return cb.exists(sq);
    }
}
