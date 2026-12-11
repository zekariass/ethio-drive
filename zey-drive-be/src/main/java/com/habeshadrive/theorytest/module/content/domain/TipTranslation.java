package com.habeshadrive.theorytest.module.content.domain;

import com.habeshadrive.theorytest.common.i18n.BaseTranslation;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "tip_translations", uniqueConstraints = @UniqueConstraint(columnNames = {"tip_id", "language_id"}))
@Getter
@Setter
@NoArgsConstructor
public class TipTranslation extends BaseTranslation {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "tip_id", nullable = false)
    private Tip tip;

    @Column(name = "content", nullable = false, columnDefinition = "TEXT")
    private String content;
}
