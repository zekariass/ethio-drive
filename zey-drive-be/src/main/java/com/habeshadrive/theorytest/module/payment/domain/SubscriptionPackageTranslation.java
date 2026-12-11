package com.habeshadrive.theorytest.module.payment.domain;

import com.habeshadrive.theorytest.common.i18n.BaseTranslation;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "subscription_package_translations", uniqueConstraints = @UniqueConstraint(columnNames = {"subscription_package_id", "language_id"}))
@Getter
@Setter
@NoArgsConstructor
public class SubscriptionPackageTranslation extends BaseTranslation {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "subscription_package_id", nullable = false)
    private SubscriptionPackage subscriptionPackage;

    @Column(name = "name", nullable = false)
    private String name;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "features_md", columnDefinition = "TEXT")
    private String featuresMd;
}
