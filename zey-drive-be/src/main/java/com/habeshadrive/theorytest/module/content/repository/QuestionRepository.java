package com.habeshadrive.theorytest.module.content.repository;

import com.habeshadrive.theorytest.module.content.domain.Question;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * Questions v2. Licence scoping is topic based (CONTRACT §3.2): a question is available for a licence category
 * when its topic's scope is empty or contains it AND (the topic has no parent, or the parent's scope is empty or
 * contains it). The "All" category has every topic.
 */
@Repository
public interface QuestionRepository extends JpaRepository<Question, Long>, JpaSpecificationExecutor<Question> {

    /** Topic ids available for {@code :licenceCategoryId} (native SQL fragment). */
    String AVAILABLE_TOPICS_SQL = "SELECT c.id FROM categories c LEFT JOIN categories p ON p.id = c.parent_id "
            + "WHERE c.deleted_at IS NULL AND c.active = TRUE "
            + "AND (p.id IS NULL OR (p.deleted_at IS NULL AND p.active = TRUE)) "
            + "AND (EXISTS (SELECT 1 FROM licence_categories a WHERE a.id = :licenceCategoryId AND a.code = 'ALL') OR ("
            + "  (NOT EXISTS (SELECT 1 FROM category_licence_categories x WHERE x.category_id = c.id) "
            + "   OR EXISTS (SELECT 1 FROM category_licence_categories x WHERE x.category_id = c.id AND x.licence_category_id = :licenceCategoryId)) "
            + "  AND (p.id IS NULL "
            + "   OR NOT EXISTS (SELECT 1 FROM category_licence_categories x WHERE x.category_id = p.id) "
            + "   OR EXISTS (SELECT 1 FROM category_licence_categories x WHERE x.category_id = p.id AND x.licence_category_id = :licenceCategoryId))))";

    String LIVE = "q.active = TRUE AND q.deleted_at IS NULL AND q.status = 'published'";

    Optional<Question> findByIdAndDeletedAtIsNull(Long id);

    Optional<Question> findByCode(String code);

    List<Question> findByCodeIn(Collection<String> codes);

    long countByCategoryIdAndActiveTrueAndDeletedAtIsNull(Long categoryId);

    long countByStatusAndActiveTrueAndDeletedAtIsNull(String status);

    @Query("SELECT COUNT(q) FROM Question q WHERE q.category.jurisdiction.id = :jurisdictionId AND q.active = true "
            + "AND q.deletedAt IS NULL AND q.status = 'published'")
    int countByJurisdictionIdAndActiveTrue(@Param("jurisdictionId") Long jurisdictionId);

    /** Published, active questions available for the licence category (the mock-test bank). */
    @Query(value = "SELECT q.* FROM questions q WHERE " + LIVE + " AND q.category_id IN (" + AVAILABLE_TOPICS_SQL + ") ORDER BY q.id",
            nativeQuery = true)
    List<Question> findPublishedForLicenceCategory(@Param("licenceCategoryId") Long licenceCategoryId);

    @Query(value = "SELECT q.id FROM questions q WHERE " + LIVE + " AND q.category_id IN (" + AVAILABLE_TOPICS_SQL + ") ORDER BY q.id",
            nativeQuery = true)
    List<Long> findPublishedIdsForLicenceCategory(@Param("licenceCategoryId") Long licenceCategoryId);

    @Query(value = "SELECT count(*) FROM questions q WHERE " + LIVE + " AND q.category_id IN (" + AVAILABLE_TOPICS_SQL + ")",
            nativeQuery = true)
    long countPublishedForLicenceCategory(@Param("licenceCategoryId") Long licenceCategoryId);

    @Query(value = "SELECT q.* FROM questions q WHERE " + LIVE + " AND q.category_id IN (" + AVAILABLE_TOPICS_SQL + ")",
            countQuery = "SELECT count(*) FROM questions q WHERE " + LIVE + " AND q.category_id IN (" + AVAILABLE_TOPICS_SQL + ")",
            nativeQuery = true)
    Page<Question> findByLicenceCategoryId(@Param("licenceCategoryId") Long licenceCategoryId, Pageable pageable);

    /** Published, active questions of the given topics (practice). */
    @Query("SELECT q FROM Question q WHERE q.category.id IN :topicIds AND q.active = TRUE AND q.deletedAt IS NULL "
            + "AND q.status = 'published' ORDER BY q.id")
    List<Question> findPublishedByTopicIds(@Param("topicIds") Collection<Long> topicIds);

    /** [topicId, count] of published active questions per topic. */
    @Query("SELECT q.category.id, count(q) FROM Question q WHERE q.active = TRUE AND q.deletedAt IS NULL "
            + "AND q.status = 'published' GROUP BY q.category.id")
    List<Object[]> countPublishedByTopic();

    /** [sectionId, count] of published active questions per book section. */
    @Query(value = "SELECT qs.book_section_id, count(*) FROM question_sections qs JOIN questions q ON q.id = qs.question_id "
            + "WHERE " + LIVE + " GROUP BY qs.book_section_id", nativeQuery = true)
    List<Object[]> countPublishedBySection();

    /** All published, active questions (content packs). */
    @Query("SELECT q FROM Question q WHERE q.active = TRUE AND q.deletedAt IS NULL AND q.status = 'published' ORDER BY q.id")
    List<Question> findAllPublished();
}
