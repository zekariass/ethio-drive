package com.habeshadrive.theorytest.module.content.domain;

import com.habeshadrive.theorytest.common.i18n.BaseTranslation;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "option_translations", uniqueConstraints = @UniqueConstraint(columnNames = {"option_id", "language_id"}))
@Getter
@Setter
@NoArgsConstructor
public class OptionTranslation extends BaseTranslation {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "option_id", nullable = false)
    private Option option;

    @Column(name = "text", nullable = false, columnDefinition = "TEXT")
    private String text;
}
