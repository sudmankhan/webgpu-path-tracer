// We bind a storage texture that we can read and write to.
@group(0) @binding(0) var screen_texture: texture_storage_2d<rgba8unorm, write>;

// We process the image in 16x16 pixel blocks
@compute @workgroup_size(16, 16)
fn computeMain(@builtin(global_invocation_id) global_id: vec3<u32>) {
    let dimensions = textureDimensions(screen_texture);
    let coords = vec2<i32>(global_id.xy);

    // Prevent threads from writing outside the texture boundaries
    if (coords.x >= i32(dimensions.x) || coords.y >= i32(dimensions.y)) {
        return;
    }

    // Generate a simple gradient based on pixel coordinates
    let r = f32(coords.x) / f32(dimensions.x);
    let b = f32(coords.y) / f32(dimensions.y);
    let color = vec4<f32>(r, 0.0, b, 1.0); // Red, Green, Blue, Alpha

    // Write the color to the texture
    textureStore(screen_texture, coords, color);
}

// --- FULLSCREEN RENDER PASS ---
// Compute shaders can't easily draw directly to the screen on all hardware.
// We use a tiny render pipeline to blast our compute texture onto the canvas.

@vertex
fn vertexMain(@builtin(vertex_index) vertexIndex : u32) -> @builtin(position) vec4<f32> {
    // A classic graphics trick to draw a full-screen triangle without vertex buffers
    var pos = array<vec2<f32>, 3>(
        vec2<f32>(-1.0, -1.0),
        vec2<f32>( 3.0, -1.0),
        vec2<f32>(-1.0,  3.0)
    );
    return vec4<f32>(pos[vertexIndex], 0.0, 1.0);
}

@group(0) @binding(0) var render_texture: texture_2d<f32>;

@fragment
fn fragmentMain(@builtin(position) pos: vec4<f32>) -> @location(0) vec4<f32> {
    let coords = vec2<i32>(pos.xy);
    return textureLoad(render_texture, coords, 0);
}