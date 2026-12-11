package com.habeshadrive.theorytest.module.content.service;

import com.habeshadrive.theorytest.module.content.domain.BookSection;
import com.habeshadrive.theorytest.module.content.domain.Category;
import com.habeshadrive.theorytest.module.content.domain.LicenceCategory;

import java.util.Set;

/**
 * Free and licence-scope rules (CONTRACT §3, §3.2). Shared by the public API, the pack builder and the mock draw.
 */
public final class ContentAccess {

    private ContentAccess() {
    }

    /** An empty scope means "every licence category". A null licence category means "no filter". */
    public static boolean scopeAllows(Set<LicenceCategory> scope, Long licenceCategoryId) {
        return licenceCategoryId == null || scope == null || scope.isEmpty()
                || scope.stream().anyMatch(l -> licenceCategoryId.equals(l.getId()));
    }

    /** The topic's own scope allows it AND (no parent, or the parent's scope allows it). */
    public static boolean topicAvailable(Category topic, Long licenceCategoryId) {
        if (topic == null) {
            return false;
        }
        if (!scopeAllows(topic.getLicenceCategories(), licenceCategoryId)) {
            return false;
        }
        Category parent = topic.getParentCategory();
        return parent == null || scopeAllows(parent.getLicenceCategories(), licenceCategoryId);
    }

    /** Topic is live (active, not deleted) and so is its parent. */
    public static boolean topicLive(Category topic) {
        if (topic == null || !Boolean.TRUE.equals(topic.getActive()) || topic.getDeletedAt() != null) {
            return false;
        }
        Category p = topic.getParentCategory();
        return p == null || Boolean.TRUE.equals(p.getActive()) && p.getDeletedAt() == null;
    }

    /** The level-1 topic: the topic itself or its parent. */
    public static Category level1(Category topic) {
        return topic.getParentCategory() != null ? topic.getParentCategory() : topic;
    }

    /** Section scope: its own scope AND its book's scope. */
    public static boolean sectionAvailable(BookSection section, Long licenceCategoryId) {
        return scopeAllows(section.getLicenceCategories(), licenceCategoryId)
                && (section.getBook() == null || scopeAllows(section.getBook().getLicenceCategories(), licenceCategoryId));
    }

    public static boolean sectionLive(BookSection s) {
        return Boolean.TRUE.equals(s.getActive()) && s.getBook() != null && Boolean.TRUE.equals(s.getBook().getActive());
    }
}
