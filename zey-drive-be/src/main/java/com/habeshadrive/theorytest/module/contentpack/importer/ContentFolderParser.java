package com.habeshadrive.theorytest.module.contentpack.importer;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.habeshadrive.theorytest.module.content.service.ContentDrafts.*;
import com.habeshadrive.theorytest.module.content.service.ContentValidationException.Issue;
import org.yaml.snakeyaml.LoaderOptions;
import org.yaml.snakeyaml.Yaml;
import org.yaml.snakeyaml.constructor.SafeConstructor;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * Reads the CONTRACT §2 folder layout into drafts. Parse problems become issues (file, code, reason);
 * nothing is written here.
 */
public class ContentFolderParser {

    private static final Pattern SECTION_FILE = Pattern.compile("^(\\d+(?:\\.\\d+)+)(?:\\.([a-z]{2,3}))?\\.md$");
    private static final ObjectMapper MAPPER = new ObjectMapper()
            .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);

    /** Everything found in the folder. */
    public static class Parsed {
        public Map<String, Object> settings = new LinkedHashMap<>();
        public final List<Located<LicenceCategoryDraft>> licenceCategories = new ArrayList<>();
        public final List<Located<TopicDraft>> topics = new ArrayList<>();
        public final List<Located<BookDraft>> books = new ArrayList<>();
        public final List<Located<SectionDraft>> sections = new ArrayList<>();
        public final List<Located<QuestionDraft>> questions = new ArrayList<>();
        public final List<Located<SignCategoryDraft>> signCategories = new ArrayList<>();
        public final List<Located<SignDraft>> signs = new ArrayList<>();
        /** media key → file */
        public final Map<String, Path> media = new TreeMap<>();
        public final List<Issue> errors = new ArrayList<>();
        public final List<Issue> warnings = new ArrayList<>();
    }

    /** A draft plus the file (relative path) it came from. */
    public record Located<T>(String file, T draft) {
    }

    private final Path root;
    private final Parsed out = new Parsed();

    private ContentFolderParser(Path root) {
        this.root = root;
    }

    public static Parsed parse(Path root) {
        ContentFolderParser p = new ContentFolderParser(root.toAbsolutePath().normalize());
        p.run();
        return p.out;
    }

    private void run() {
        if (!Files.isDirectory(root)) {
            error(root.toString(), null, "content folder does not exist");
            return;
        }
        Path settings = root.resolve("settings.yaml");
        if (Files.exists(settings)) {
            Object y = yaml(settings);
            if (y instanceof Map<?, ?> m) {
                m.forEach((k, v) -> out.settings.put(String.valueOf(k), v));
            } else if (y != null) {
                error(rel(settings), null, "settings.yaml must be a map");
            }
        }
        Path lcs = root.resolve("licence-categories.yaml");
        if (Files.exists(lcs)) {
            for (Map<String, Object> m : list(lcs)) {
                add(out.licenceCategories, lcs, m, LicenceCategoryDraft.class);
            }
        }
        Path topics = root.resolve("topics.yaml");
        if (Files.exists(topics)) {
            for (Map<String, Object> m : list(topics)) {
                Object children = m.remove("children");
                TopicDraft parent = add(out.topics, topics, m, TopicDraft.class);
                if (children instanceof List<?> kids) {
                    for (Object k : kids) {
                        if (k instanceof Map<?, ?> km) {
                            @SuppressWarnings("unchecked")
                            Map<String, Object> child = new LinkedHashMap<>((Map<String, Object>) km);
                            if (child.containsKey("children")) {
                                error(rel(topics), String.valueOf(child.get("code")), "topics have two levels; remove nested children");
                                child.remove("children");
                            }
                            TopicDraft c = add(out.topics, topics, child, TopicDraft.class);
                            if (c != null && parent != null) {
                                c.setParentCode(parent.getCode());
                            }
                        } else {
                            error(rel(topics), parent == null ? null : parent.getCode(), "each child topic must be a map");
                        }
                    }
                } else if (children != null) {
                    error(rel(topics), parent == null ? null : parent.getCode(), "children must be a list");
                }
            }
        }
        Path book = root.resolve("book");
        if (Files.isDirectory(book)) {
            try (Stream<Path> chapters = Files.list(book)) {
                chapters.filter(Files::isDirectory).sorted().forEach(this::chapter);
            } catch (IOException e) {
                error(rel(book), null, e.getMessage());
            }
        }
        Path questions = root.resolve("questions");
        if (Files.isDirectory(questions)) {
            try (Stream<Path> files = Files.list(questions)) {
                files.filter(f -> f.toString().endsWith(".yaml") || f.toString().endsWith(".yml")).sorted().forEach(f -> {
                    for (Map<String, Object> m : list(f)) {
                        add(out.questions, f, m, QuestionDraft.class);
                    }
                });
            } catch (IOException e) {
                error(rel(questions), null, e.getMessage());
            }
        }
        Path signs = root.resolve("traffic-signs.yaml");
        if (Files.exists(signs)) {
            Object y = yaml(signs);
            if (y instanceof Map<?, ?> m) {
                for (Map<String, Object> c : asList(signs, m.get("categories"))) {
                    add(out.signCategories, signs, c, SignCategoryDraft.class);
                }
                for (Map<String, Object> s : asList(signs, m.get("signs"))) {
                    add(out.signs, signs, s, SignDraft.class);
                }
            } else if (y != null) {
                error(rel(signs), null, "traffic-signs.yaml must be a map with 'categories' and 'signs'");
            }
        }
        Path media = root.resolve("media");
        if (Files.isDirectory(media)) {
            try (Stream<Path> files = Files.walk(media)) {
                files.filter(Files::isRegularFile)
                        .filter(f -> !f.getFileName().toString().startsWith("."))
                        .forEach(f -> out.media.put(media.relativize(f).toString().replace('\\', '/'), f));
            } catch (IOException e) {
                error(rel(media), null, e.getMessage());
            }
        }
    }

    private void chapter(Path dir) {
        Path chapterFile = dir.resolve("_chapter.yaml");
        BookDraft book = null;
        if (Files.exists(chapterFile)) {
            Object y = yaml(chapterFile);
            if (y instanceof Map<?, ?> m) {
                @SuppressWarnings("unchecked")
                Map<String, Object> map = new LinkedHashMap<>((Map<String, Object>) m);
                book = add(out.books, chapterFile, map, BookDraft.class);
            } else {
                error(rel(chapterFile), null, "_chapter.yaml must be a map");
            }
        } else {
            error(rel(dir), null, "missing _chapter.yaml");
        }
        Map<String, Located<SectionDraft>> byNumber = new LinkedHashMap<>();
        List<Path> translations = new ArrayList<>();
        try (Stream<Path> files = Files.list(dir)) {
            for (Path f : files.filter(Files::isRegularFile).sorted().toList()) {
                String name = f.getFileName().toString();
                if (name.equals("_chapter.yaml") || name.startsWith(".")) {
                    continue;
                }
                Matcher m = SECTION_FILE.matcher(name);
                if (!m.matches()) {
                    warn(rel(f), null, "ignored: section files are named <number>.md or <number>.<lang>.md");
                    continue;
                }
                if (m.group(2) != null) {
                    translations.add(f);
                    continue;
                }
                SectionDraft s = section(f, "am");
                if (s == null) {
                    continue;
                }
                if (!m.group(1).equals(s.getNumber())) {
                    error(rel(f), s.getNumber(), "front matter number '" + s.getNumber() + "' does not match the file name");
                }
                if (book != null && book.getCode() != null) {
                    s.setBookCode(book.getCode());
                }
                Located<SectionDraft> loc = new Located<>(rel(f), s);
                out.sections.add(loc);
                byNumber.put(s.getNumber(), loc);
            }
        } catch (IOException e) {
            error(rel(dir), null, e.getMessage());
        }
        for (Path f : translations) {
            Matcher m = SECTION_FILE.matcher(f.getFileName().toString());
            m.matches();
            String lang = m.group(2);
            Located<SectionDraft> base = byNumber.get(m.group(1));
            if (base == null) {
                error(rel(f), m.group(1), "translation without the Amharic file " + m.group(1) + ".md");
                continue;
            }
            SectionDraft t = section(f, lang);
            if (t == null) {
                continue;
            }
            if (!m.group(1).equals(t.getNumber())) {
                error(rel(f), t.getNumber(), "front matter number does not match the file name");
            }
            String title = t.getTitle() == null ? null : t.getTitle().getOrDefault(lang, t.getTitle().get("am"));
            if (title != null) {
                base.draft().getTitle().put(lang, title);
            }
            base.draft().getBodyMd().put(lang, t.getBodyMd().get(lang));
        }
    }

    /** Parses one section markdown file (front matter + body) for {@code lang}. */
    @SuppressWarnings("unchecked")
    private SectionDraft section(Path f, String lang) {
        String text;
        try {
            text = Files.readString(f, StandardCharsets.UTF_8).replace("\r\n", "\n");
        } catch (IOException e) {
            error(rel(f), null, e.getMessage());
            return null;
        }
        if (text.startsWith("﻿")) {
            text = text.substring(1);
        }
        if (!text.startsWith("---\n")) {
            error(rel(f), null, "missing front matter (the file must start with ---)");
            return null;
        }
        int end = text.indexOf("\n---", 4);
        if (end < 0) {
            error(rel(f), null, "front matter is not closed with ---");
            return null;
        }
        String fm = text.substring(4, end);
        int bodyStart = text.indexOf('\n', end + 4);
        String body = bodyStart < 0 ? "" : text.substring(bodyStart + 1).strip();
        Object y;
        try {
            y = loadYaml(fm);
        } catch (Exception e) {
            error(rel(f), null, "front matter YAML: " + firstLine(e.getMessage()));
            return null;
        }
        if (!(y instanceof Map<?, ?> m)) {
            error(rel(f), null, "front matter must be a map");
            return null;
        }
        Map<String, Object> map = new LinkedHashMap<>((Map<String, Object>) m);
        if (map.get("title") instanceof String s) {
            map.put("title", new LinkedHashMap<>(Map.of(lang, s)));
        }
        SectionDraft d = convert(rel(f), map, SectionDraft.class);
        if (d == null) {
            return null;
        }
        if (d.getNumber() == null) {
            error(rel(f), null, "front matter 'number' is required");
            return null;
        }
        if (d.getTitle() == null) {
            d.setTitle(new LinkedHashMap<>());
        } else {
            d.setTitle(new LinkedHashMap<>(d.getTitle()));
        }
        Map<String, String> bodies = new LinkedHashMap<>();
        bodies.put(lang, body);
        d.setBodyMd(bodies);
        return d;
    }

    // ------------------------------------------------------------------ helpers

    private <T> T add(List<Located<T>> list, Path file, Map<String, Object> map, Class<T> type) {
        T d = convert(rel(file), map, type);
        if (d != null) {
            list.add(new Located<>(rel(file), d));
        }
        return d;
    }

    private <T> T convert(String file, Map<String, Object> map, Class<T> type) {
        Object code = map.getOrDefault("code", map.get("number"));
        String c = code == null ? null : String.valueOf(code);
        for (String k : List.of("number", "section")) {
            if (map.get(k) instanceof Number) {
                error(file, c, "'" + k + "' must be quoted, e.g. " + k + ": \"1.1\"");
                return null;
            }
        }
        if (map.get("sections") instanceof List<?> l && l.stream().anyMatch(x -> x instanceof Number)) {
            error(file, c, "section numbers must be quoted, e.g. sections: [\"1.1.1\"]");
            return null;
        }
        for (Map.Entry<String, Object> e : map.entrySet()) {
            if (e.getValue() instanceof Map<?, ?> tm && List.of("name", "description", "title", "text", "explanation").contains(e.getKey())) {
                for (Object v : tm.values()) {
                    if (v != null && !(v instanceof String)) {
                        error(file, c, "'" + e.getKey() + "' values must be text");
                        return null;
                    }
                }
            }
        }
        try {
            return MAPPER.convertValue(map, type);
        } catch (IllegalArgumentException e) {
            error(file, c, "invalid fields: " + firstLine(e.getMessage()));
            return null;
        }
    }

    // ------------------------------------------------------------------ YAML loading

    private static final char SUPP_OPEN = '\uE000';
    private static final char SUPP_CLOSE = '\uE001';
    private static final Pattern SUPP_TOKEN = Pattern.compile(SUPP_OPEN + "([0-9a-f]{5,6})" + SUPP_CLOSE);

    /**
     * Parses YAML text. SnakeYAML's stream reader can fail with
     * "Range [1024, 1024 + 1) out of bounds" when a character outside the Basic
     * Multilingual Plane (an emoji such as 📖, stored as a surrogate pair) falls
     * across its 1024-character read buffer. To make that impossible, every such
     * character is swapped for a private-use token before parsing and swapped
     * back in every string of the result.
     */
    static Object loadYaml(String text) {
        Object y = new Yaml(new SafeConstructor(new LoaderOptions())).load(protectSupplementary(text));
        return restoreSupplementary(y);
    }

    static String protectSupplementary(String s) {
        StringBuilder out = null;
        for (int i = 0; i < s.length(); ) {
            int cp = s.codePointAt(i);
            int len = Character.charCount(cp);
            if (Character.isSupplementaryCodePoint(cp)) {
                if (out == null) {
                    out = new StringBuilder(s.length() + 16).append(s, 0, i);
                }
                out.append(SUPP_OPEN).append(String.format("%05x", cp)).append(SUPP_CLOSE);
            } else if (out != null) {
                out.append(s, i, i + len);
            }
            i += len;
        }
        return out == null ? s : out.toString();
    }

    static Object restoreSupplementary(Object y) {
        if (y instanceof String s) {
            if (s.indexOf(SUPP_OPEN) < 0) {
                return s;
            }
            Matcher m = SUPP_TOKEN.matcher(s);
            StringBuilder sb = new StringBuilder();
            while (m.find()) {
                m.appendReplacement(sb, Matcher.quoteReplacement(new String(Character.toChars(Integer.parseInt(m.group(1), 16)))));
            }
            m.appendTail(sb);
            return sb.toString();
        }
        if (y instanceof Map<?, ?> map) {
            Map<Object, Object> out = new LinkedHashMap<>();
            map.forEach((k, v) -> out.put(restoreSupplementary(k), restoreSupplementary(v)));
            return out;
        }
        if (y instanceof List<?> list) {
            List<Object> out = new ArrayList<>(list.size());
            list.forEach(v -> out.add(restoreSupplementary(v)));
            return out;
        }
        return y;
    }

    private Object yaml(Path f) {
        try {
            String s = Files.readString(f, StandardCharsets.UTF_8);
            return loadYaml(s);
        } catch (Exception e) {
            error(rel(f), null, "YAML: " + firstLine(e.getMessage()));
            return null;
        }
    }

    private List<Map<String, Object>> list(Path f) {
        Object y = yaml(f);
        if (y == null) {
            return List.of();
        }
        return asList(f, y);
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> asList(Path f, Object y) {
        if (y == null) {
            return List.of();
        }
        if (!(y instanceof List<?> l)) {
            error(rel(f), null, "expected a list");
            return List.of();
        }
        List<Map<String, Object>> out2 = new ArrayList<>();
        for (Object o : l) {
            if (o instanceof Map<?, ?> m) {
                out2.add(new LinkedHashMap<>((Map<String, Object>) m));
            } else {
                error(rel(f), null, "each list item must be a map");
            }
        }
        return out2;
    }

    private String rel(Path p) {
        try {
            return root.relativize(p.toAbsolutePath().normalize()).toString().replace('\\', '/');
        } catch (IllegalArgumentException e) {
            return p.toString();
        }
    }

    private void error(String file, String code, String reason) {
        out.errors.add(new Issue(file, code, reason));
    }

    private void warn(String file, String code, String reason) {
        out.warnings.add(new Issue(file, code, reason));
    }

    private static String firstLine(String s) {
        if (s == null) {
            return "";
        }
        int i = s.indexOf('\n');
        return i < 0 ? s : s.substring(0, i);
    }
}
