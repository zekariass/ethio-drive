package com.habeshadrive.theorytest.module.content.service;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;

/** One or more content rule violations (400 CONTENT_VALIDATION). Each issue carries file, code and reason. */
public class ContentValidationException extends RuntimeException {

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Issue(String file, String code, String reason) {
        @Override
        public String toString() {
            return (file == null ? "-" : file) + " :: " + (code == null ? "-" : code) + " :: " + reason;
        }
    }

    private final List<Issue> issues;

    public ContentValidationException(List<Issue> issues) {
        super(issues.size() == 1 ? issues.get(0).reason() : issues.size() + " content validation errors");
        this.issues = List.copyOf(issues);
    }

    public static ContentValidationException of(String code, List<String> reasons) {
        return new ContentValidationException(reasons.stream().map(r -> new Issue(null, code, r)).toList());
    }

    public List<Issue> getIssues() {
        return issues;
    }
}
