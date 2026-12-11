package com.habeshadrive.theorytest.module.content.domain;

import com.habeshadrive.theorytest.common.i18n.BaseTranslation;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "explanation_translations", uniqueConstraints = @UniqueConstraint(columnNames = {"explanation_id", "language_id"}))
@Getter
@Setter
@NoArgsConstructor
public class ExplanationTranslation extends BaseTranslation {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "explanation_id", nullable = false)
    private Explanation explanation;

    @Column(name = "body", nullable = false, columnDefinition = "TEXT")
    private String body;
}
