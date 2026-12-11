package com.habeshadrive.theorytest.common.validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

@Target({ElementType.TYPE})
@Retention(RetentionPolicy.RUNTIME)
@Constraint(validatedBy = TextOrAssetsValidator.class)
public @interface TextOrAssets {
    String message() default "Either text or asset must be provided";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}
