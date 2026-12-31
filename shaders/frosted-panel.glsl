// The film behind an open panel, as through frosted glass. The page cannot do this itself: the
// picture belongs to another window. `longtake_panel` says where the panel begins, as a share of
// the width of the picture. The blur is worked out on a small copy, so it costs next to nothing.

//!PARAM longtake_panel
//!TYPE DYNAMIC float
//!MINIMUM 0.0
//!MAXIMUM 1.0
1.0

//!HOOK OUTPUT
//!BIND HOOKED
//!SAVE LONGTAKE_SMALL
//!WIDTH HOOKED.w HOOKED.h / 180 *
//!HEIGHT 180
//!DESC frosted panel (small copy)
vec4 hook() {
    vec2 step_size = vec2(HOOKED_size.y / HOOKED_size.x, 1.0) / (6.0 * 180.0);
    vec4 sum = vec4(0.0);
    for (int row = 0; row < 6; row++)
        for (int column = 0; column < 6; column++)
            sum += HOOKED_tex(HOOKED_pos + (vec2(column, row) - 2.5) * step_size);
    return sum / 36.0;
}

//!HOOK OUTPUT
//!BIND LONGTAKE_SMALL
//!SAVE LONGTAKE_ACROSS
//!WIDTH LONGTAKE_SMALL.w
//!HEIGHT LONGTAKE_SMALL.h
//!DESC frosted panel (across)
vec4 hook() {
    vec4 sum = vec4(0.0);
    float weights = 0.0;
    for (int place = -10; place <= 10; place++) {
        float weight = exp(-float(place * place) / 40.0);
        sum += weight * LONGTAKE_SMALL_texOff(vec2(place, 0));
        weights += weight;
    }
    return sum / weights;
}

//!HOOK OUTPUT
//!BIND LONGTAKE_ACROSS
//!SAVE LONGTAKE_FROST
//!WIDTH LONGTAKE_ACROSS.w
//!HEIGHT LONGTAKE_ACROSS.h
//!DESC frosted panel (down)
vec4 hook() {
    vec4 sum = vec4(0.0);
    float weights = 0.0;
    for (int place = -10; place <= 10; place++) {
        float weight = exp(-float(place * place) / 40.0);
        sum += weight * LONGTAKE_ACROSS_texOff(vec2(0, place));
        weights += weight;
    }
    return sum / weights;
}

//!HOOK OUTPUT
//!BIND HOOKED
//!BIND LONGTAKE_FROST
//!DESC frosted panel
vec4 hook() {
    if (HOOKED_pos.x < longtake_panel) return HOOKED_tex(HOOKED_pos);
    return LONGTAKE_FROST_tex(LONGTAKE_FROST_pos);
}
