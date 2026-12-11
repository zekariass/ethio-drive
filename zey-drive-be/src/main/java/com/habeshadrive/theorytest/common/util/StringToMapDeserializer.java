package com.habeshadrive.theorytest.common.util;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.JsonDeserializer;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.util.Map;

public class StringToMapDeserializer extends JsonDeserializer<Map<String, Object>> {

    private static final ObjectMapper objectMapper = new ObjectMapper();

    @Override
    public Map<String, Object> deserialize(JsonParser p, DeserializationContext ctxt) throws IOException {
        String value = p.getValueAsString();
        
        if (value == null || value.isEmpty()) {
            return null;
        }
        
        // If it's already a JSON object (not a string), parse it normally
        if (p.getCurrentToken().isStructStart()) {
            return p.readValueAs(new TypeReference<Map<String, Object>>() {});
        }
        
        // If it's a JSON string, deserialize the string content
        try {
            return objectMapper.readValue(value, new TypeReference<Map<String, Object>>() {});
        } catch (Exception e) {
            // If deserialization fails, return null or throw exception
            return null;
        }
    }
}
