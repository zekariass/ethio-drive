package com.habeshadrive.theorytest.module.content.domain;

import com.habeshadrive.theorytest.common.i18n.BaseTranslation;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "book_translations", uniqueConstraints = @UniqueConstraint(columnNames = {"book_id", "language_id"}))
@Getter
@Setter
@NoArgsConstructor
public class BookTranslation extends BaseTranslation {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "book_id", nullable = false)
    private Book book;

    @Column(name = "title", nullable = false, length = 500)
    private String title;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;
}
