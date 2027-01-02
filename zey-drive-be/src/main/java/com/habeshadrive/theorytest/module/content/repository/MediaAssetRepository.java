package com.habeshadrive.theorytest.module.content.repository;

import com.habeshadrive.theorytest.module.content.domain.MediaAsset;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.*;

@Repository
public interface MediaAssetRepository extends JpaRepository<MediaAsset, Long> {
    Optional<MediaAsset> findByKey(String key);

    /**
     * Keys of the pictures something points at: a question, an answer, a sign, a sign category, or the text of a book
     * section or explanation ({@code ![..](media:key)}). Hidden, draft and waiting items count as well.
     */
    @Query(nativeQuery = true, value = """
            SELECT m.key FROM media_assets m WHERE m.id IN (
                SELECT media_asset_id FROM questions WHERE deleted_at IS NULL
                UNION SELECT o.media_asset_id FROM options o JOIN questions q ON q.id = o.question_id
                       WHERE o.deleted_at IS NULL AND q.deleted_at IS NULL
                UNION SELECT media_asset_id FROM traffic_signs WHERE deleted_at IS NULL
                UNION SELECT media_asset_id FROM traffic_sign_categories WHERE deleted_at IS NULL)
            UNION
            SELECT r.m[1] FROM book_section_translations t,
                   regexp_matches(t.body_md, '[(]media:([^)[:space:]]+)[)]', 'g') AS r(m)
            UNION
            SELECT r.m[1] FROM explanation_translations t JOIN explanations e ON e.id = t.explanation_id
                   JOIN questions q ON q.id = e.question_id,
                   regexp_matches(t.body, '[(]media:([^)[:space:]]+)[)]', 'g') AS r(m)
             WHERE e.deleted_at IS NULL AND q.deleted_at IS NULL
            """)
    Set<String> findUsedKeys();
}
