package com.habeshadrive.theorytest.module.content.domain;

import com.habeshadrive.theorytest.common.i18n.BaseTranslation;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "traffic_sign_category_translations", uniqueConstraints = @UniqueConstraint(columnNames = {"traffic_sign_category_id", "language_id"}))
@Getter
@Setter
@NoArgsConstructor
public class TrafficSignCategoryTranslation extends BaseTranslation {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "traffic_sign_category_id", nullable = false)
    private TrafficSignCategory trafficSignCategory;

    @Column(name = "name", nullable = false)
    private String name;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;
}
