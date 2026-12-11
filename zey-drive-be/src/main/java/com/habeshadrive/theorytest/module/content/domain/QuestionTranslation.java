package com.habeshadrive.theorytest.module.content.domain;

import com.habeshadrive.theorytest.common.i18n.BaseTranslation;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "question_translations", uniqueConstraints = @UniqueConstraint(columnNames = {"question_id", "language_id"}))
@Getter
@Setter
@NoArgsConstructor
public class QuestionTranslation extends BaseTranslation {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "question_id", nullable = false)
    private Question question;

    @Column(name = "question_text", nullable = false, columnDefinition = "TEXT")
    private String questionText;
}
