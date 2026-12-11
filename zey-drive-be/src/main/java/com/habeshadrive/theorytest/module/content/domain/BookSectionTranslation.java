package com.habeshadrive.theorytest.module.content.domain;

import com.habeshadrive.theorytest.common.i18n.BaseTranslation;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "book_section_translations", uniqueConstraints = @UniqueConstraint(columnNames = {"book_section_id", "language_id"}))
@Getter
@Setter
@NoArgsConstructor
public class BookSectionTranslation extends BaseTranslation {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "book_section_id", nullable = false)
    private BookSection bookSection;

    @Column(name = "title", nullable = false, length = 500)
    private String title;

    @Column(name = "body_md", columnDefinition = "TEXT")
    private String bodyMd;
}
