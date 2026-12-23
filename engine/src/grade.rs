use crate::{blur::blur, color::luma};

/// How a picture is developed. Amounts run from 0 to 1 unless noted.
#[derive(Clone, Debug, PartialEq)]
pub struct Grade {
    /// -1 to 1.
    pub exposure: f32,
    /// -1 to 1.
    pub contrast: f32,
    /// -1 is black and white, 1 is twice as vivid.
    pub saturation: f32,
    /// -1 is cold, 1 is warm.
    pub warmth: f32,
    /// Lifts the blacks, like a worn print.
    pub fade: f32,
    pub vignette: f32,
    pub grain: f32,
    /// Red and cyan fringes, growing towards the edges.
    pub fringe: f32,
    /// Print dots in place of continuous tone.
    pub halftone: f32,
    /// Pixels.
    pub blur: f32,
    /// How far the picture is replaced by a ramp from black through `shadow` to `light`.
    pub duotone: f32,
    pub shadow: [f32; 3],
    pub light: [f32; 3],
}

impl Grade {
    pub const LEN: usize = 17;

    /// The order here is the order in `src/lib/engine/grade.ts`.
    pub fn from_slice(v: &[f32]) -> Self {
        Self {
            exposure: v[0],
            contrast: v[1],
            saturation: v[2],
            warmth: v[3],
            fade: v[4],
            vignette: v[5],
            grain: v[6],
            fringe: v[7],
            halftone: v[8],
            blur: v[9],
            duotone: v[10],
            shadow: [v[11], v[12], v[13]],
            light: [v[14], v[15], v[16]],
        }
    }
}

pub fn apply(pixels: &mut [u8], width: usize, height: usize, grade: &Grade) {
    if width == 0 || height == 0 {
        return;
    }
    blur(pixels, width, height, grade.blur.max(0.0).round() as usize);
    if grade.fringe > 0.0 {
        fringe(pixels, width, height, grade.fringe);
    }
    tone(pixels, grade);
    if grade.duotone > 0.0 {
        duotone(pixels, grade);
    }
    if grade.halftone > 0.0 {
        halftone(pixels, width, height, grade.halftone);
    }
    if grade.vignette > 0.0 || grade.grain > 0.0 {
        finish(pixels, width, height, grade);
    }
}

fn mix(a: f32, b: f32, t: f32) -> f32 {
    a + (b - a) * t
}

fn byte(v: f32) -> u8 {
    v.clamp(0.0, 255.0) as u8
}

/// Exposure, warmth, contrast and fade are the same for every pixel of a value,
/// so they become three tables. Only saturation needs the whole pixel.
fn tone(pixels: &mut [u8], grade: &Grade) {
    let gain = 2f32.powf(grade.exposure);
    let warm = [1.0 + 0.16 * grade.warmth, 1.0 + 0.02 * grade.warmth, 1.0 - 0.18 * grade.warmth];
    let tables = warm.map(|warm| {
        let mut table = [0u8; 256];
        for (i, slot) in table.iter_mut().enumerate() {
            let v = (i as f32 / 255.0 * gain * warm).min(1.0);
            // An S curve for more contrast, a pull towards mid grey for less.
            let curved = v * v * (3.0 - 2.0 * v);
            let v = if grade.contrast >= 0.0 { mix(v, curved, grade.contrast) } else { mix(v, 0.5, -grade.contrast * 0.6) };
            *slot = byte(mix(v, 0.16 + v * 0.8, grade.fade) * 255.0 + 0.5);
        }
        table
    });
    let vivid = 1.0 + grade.saturation;
    let plain = grade.saturation.abs() < 0.001;
    for pixel in pixels.chunks_exact_mut(4) {
        let rgb = [tables[0][pixel[0] as usize], tables[1][pixel[1] as usize], tables[2][pixel[2] as usize]];
        if plain {
            pixel[..3].copy_from_slice(&rgb);
            continue;
        }
        let grey = f32::from(luma(rgb[0], rgb[1], rgb[2]));
        for (slot, v) in pixel.iter_mut().zip(rgb) {
            *slot = byte(grey + (f32::from(v) - grey) * vivid + 0.5);
        }
    }
}

fn duotone(pixels: &mut [u8], grade: &Grade) {
    let mut histogram = [0usize; 256];
    for pixel in pixels.chunks_exact(4) {
        histogram[luma(pixel[0], pixel[1], pixel[2]) as usize] += 1;
    }
    // Stretch between the 1st and 99th percentile, so flat stills still read as two tones.
    let edge = pixels.len() / 400;
    let find = |mut order: Box<dyn Iterator<Item = usize>>| {
        let mut seen = 0;
        order.find(|&i| {
            seen += histogram[i];
            seen > edge
        })
    };
    let low = find(Box::new(0..256)).unwrap_or(0) as f32;
    let high = find(Box::new((0..256).rev())).unwrap_or(255) as f32;

    // Highlights stop near the tint: any paler and white type set over them disappears.
    let peak = grade.light.map(|v| v + (255.0 - v) * 0.15);
    let stops = [(0.0, [0.0; 3]), (0.3, grade.shadow), (0.86, grade.light), (1.0, peak)];
    let mut ramp = [[0f32; 3]; 256];
    for (i, slot) in ramp.iter_mut().enumerate() {
        let at = ((i as f32 - low) / (high - low).max(1.0)).clamp(0.0, 1.0);
        let next = stops.iter().position(|(stop, _)| *stop >= at).unwrap_or(3).max(1);
        let ((from, a), (to, b)) = (stops[next - 1], stops[next]);
        let t = (at - from) / (to - from);
        *slot = std::array::from_fn(|c| mix(a[c], b[c], t));
    }
    for pixel in pixels.chunks_exact_mut(4) {
        let tone = ramp[luma(pixel[0], pixel[1], pixel[2]) as usize];
        for (slot, v) in pixel.iter_mut().zip(tone) {
            *slot = byte(mix(f32::from(*slot), v, grade.duotone) + 0.5);
        }
    }
}

fn fringe(pixels: &mut [u8], width: usize, height: usize, amount: f32) {
    let reach = amount * width as f32 * 0.012;
    let source = pixels.to_vec();
    let middle = width as f32 / 2.0;
    for x in 0..width {
        // At least a third of the shift everywhere, all of it at the sides.
        let away = (x as f32 - middle) / middle;
        let shift = (reach * (0.33 * away.signum() + 0.67 * away)).round() as isize;
        let clamp = |x: isize| x.clamp(0, width as isize - 1) as usize;
        let (red, blue) = (clamp(x as isize - shift), clamp(x as isize + shift));
        for y in 0..height {
            pixels[(y * width + x) * 4] = source[(y * width + red) * 4];
            pixels[(y * width + x) * 4 + 2] = source[(y * width + blue) * 4 + 2];
        }
    }
}

/// Dots on a grid turned 45 degrees, larger where the picture is brighter.
fn halftone(pixels: &mut [u8], width: usize, height: usize, amount: f32) {
    let cell = (width.max(height) as f32 / 150.0).max(3.0);
    let turn = std::f32::consts::FRAC_1_SQRT_2;
    for y in 0..height {
        for x in 0..width {
            let (u, v) = ((x as f32 + y as f32) * turn / cell, (y as f32 - x as f32) * turn / cell);
            let off = (u - u.floor() - 0.5).hypot(v - v.floor() - 0.5);
            let pixel = &mut pixels[(y * width + x) * 4..][..3];
            let size = (f32::from(luma(pixel[0], pixel[1], pixel[2])) / 255.0).sqrt() * 0.74;
            let ink = ((size - off) * cell + 0.5).clamp(0.0, 1.0);
            for slot in pixel {
                let v = f32::from(*slot);
                *slot = byte(mix(v, (v * 1.25 + 18.0) * ink, amount) + 0.5);
            }
        }
    }
}

/// Vignette and grain need the position of each pixel, so they share one pass.
fn finish(pixels: &mut [u8], width: usize, height: usize, grade: &Grade) {
    let (cx, cy) = (width as f32 / 2.0, height as f32 / 2.0);
    // Grain is sized to the picture, so a thumbnail and the full card look alike.
    let coarse = (width.max(height) as f32 / 1100.0).max(1.0);
    for y in 0..height {
        let dy = (y as f32 - cy) / cy;
        for x in 0..width {
            let dx = (x as f32 - cx) / cx;
            let far = ((dx * dx + dy * dy) / 2.0).min(1.0);
            let shade = 1.0 - grade.vignette * far * far * (3.0 - 2.0 * far);
            let pixel = &mut pixels[(y * width + x) * 4..][..3];
            let light = f32::from(luma(pixel[0], pixel[1], pixel[2])) / 255.0;
            // Film shows its grain in the mid tones.
            let speck = noise((x as f32 / coarse) as u32, (y as f32 / coarse) as u32) * grade.grain * 74.0 * (0.35 + 2.6 * light * (1.0 - light));
            for slot in pixel {
                *slot = byte(f32::from(*slot) * shade + speck + 0.5);
            }
        }
    }
}

/// The same place always gets the same value, -1 to 1, so exports match the preview.
fn noise(x: u32, y: u32) -> f32 {
    let mut n = x.wrapping_mul(0x9E37_79B1) ^ y.wrapping_mul(0x85EB_CA77);
    n = (n ^ (n >> 15)).wrapping_mul(0x2C1B_3C6D);
    n = (n ^ (n >> 12)).wrapping_mul(0x297A_2D39);
    n ^= n >> 15;
    ((n & 0xFFFF) as f32 + (n >> 16) as f32) / 65535.0 - 1.0
}

#[cfg(test)]
mod tests {
    use super::*;

    fn plain() -> Grade {
        Grade::from_slice(&[0.0; Grade::LEN])
    }

    fn ramp() -> Vec<u8> {
        (0..64u32 * 64).flat_map(|i| [(i % 64 * 4) as u8, (i / 64 * 4) as u8, 90, 255]).collect()
    }

    #[test]
    fn changes_nothing_at_zero() {
        let mut pixels = ramp();
        apply(&mut pixels, 64, 64, &plain());
        assert_eq!(pixels, ramp());
    }

    #[test]
    fn never_touches_transparency() {
        let mut pixels = ramp();
        let all = Grade { exposure: 0.4, contrast: 0.5, saturation: 0.3, warmth: 0.4, fade: 0.4, vignette: 0.8, grain: 1.0, fringe: 1.0, halftone: 0.5, duotone: 0.6, light: [255.0, 90.0, 60.0], ..plain() };
        apply(&mut pixels, 64, 64, &all);
        assert!(pixels.chunks_exact(4).all(|p| p[3] == 255));
    }

    #[test]
    fn full_desaturation_is_grey() {
        let mut pixels = ramp();
        apply(&mut pixels, 64, 64, &Grade { saturation: -1.0, ..plain() });
        assert!(pixels.chunks_exact(4).all(|p| p[0] == p[1] && p[1] == p[2]));
    }

    #[test]
    fn duotone_runs_from_black_to_the_light_colour() {
        let mut pixels: Vec<u8> = (0..=255u8).flat_map(|v| [v, v, v, 255]).collect();
        apply(&mut pixels, 256, 1, &Grade { duotone: 1.0, shadow: [30.0, 0.0, 40.0], light: [255.0, 80.0, 60.0], ..plain() });
        assert_eq!(&pixels[..3], &[0, 0, 0]);
        let last = &pixels[255 * 4..][..3];
        assert!(last[0] == 255 && last[1] < 120, "{last:?}");
    }

    #[test]
    fn vignette_darkens_corners_only() {
        let mut pixels = [200u8, 200, 200, 255].repeat(65 * 65);
        apply(&mut pixels, 65, 65, &Grade { vignette: 1.0, ..plain() });
        assert!(pixels[0] < 20);
        assert!(pixels[(32 * 65 + 32) * 4] >= 199);
    }

    #[test]
    fn grain_is_repeatable_and_balanced() {
        let grain = Grade { grain: 1.0, ..plain() };
        let make = || {
            let mut pixels = [128u8, 128, 128, 255].repeat(100 * 100);
            apply(&mut pixels, 100, 100, &grain);
            pixels
        };
        let pixels = make();
        assert_eq!(pixels, make());
        let mean = pixels.chunks_exact(4).map(|p| f64::from(p[0])).sum::<f64>() / 10_000.0;
        assert!((mean - 128.0).abs() < 2.0, "{mean}");
    }

    #[test]
    fn survives_the_smallest_pictures() {
        for (w, h) in [(0, 0), (1, 1), (1, 7), (7, 1)] {
            let mut pixels = vec![120u8; w * h * 4];
            apply(&mut pixels, w, h, &Grade { blur: 6.0, fringe: 1.0, halftone: 1.0, vignette: 1.0, grain: 1.0, duotone: 1.0, ..plain() });
        }
    }
}
