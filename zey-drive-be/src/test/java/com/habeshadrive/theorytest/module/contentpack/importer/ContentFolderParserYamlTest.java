package com.habeshadrive.theorytest.module.contentpack.importer;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** Emoji (characters outside the BMP) anywhere in a YAML file must load, whatever their offset. */
class ContentFolderParserYamlTest {

    @Test
    void emojiAcrossTheReadBufferBoundaryLoads() {
        // Put "📖" at every offset around SnakeYAML's 1024-char buffer boundary.
        for (int pad = 1000; pad <= 1040; pad++) {
            String yaml = "# " + "x".repeat(pad) + "\n- text: \"ክፍል (📖 1.2.1) 🚗\"\n";
            Object y = ContentFolderParser.loadYaml(yaml);
            assertThat(y).isInstanceOf(List.class);
            @SuppressWarnings("unchecked")
            Map<String, Object> first = ((List<Map<String, Object>>) y).get(0);
            assertThat(first.get("text")).isEqualTo("ክፍል (📖 1.2.1) 🚗");
        }
    }

    @Test
    void textWithoutEmojiIsUnchanged() {
        assertThat(ContentFolderParser.protectSupplementary("ሀ ለ ሐ: plain")).isEqualTo("ሀ ለ ሐ: plain");
        assertThat(ContentFolderParser.loadYaml("a: { am: \"ሰላም\" }")).isEqualTo(Map.of("a", Map.of("am", "ሰላም")));
    }
}
