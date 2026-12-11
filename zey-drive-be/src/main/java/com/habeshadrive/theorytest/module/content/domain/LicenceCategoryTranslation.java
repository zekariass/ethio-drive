package com.habeshadrive.theorytest.module.content.domain;

import com.habeshadrive.theorytest.common.i18n.BaseTranslation;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "licence_category_translations", uniqueConstraints = @UniqueConstraint(columnNames = {"licence_category_id", "language_id"}))
@Getter
@Setter
@NoArgsConstructor
public class LicenceCategoryTranslation extends BaseTranslation {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "licence_category_id", nullable = false)
    private LicenceCategory licenceCategory;

    @Column(name = "name", nullable = false)
    private String name;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;
}
