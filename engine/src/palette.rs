use crate::color::{Oklch, Rgb};

const BINS: usize = 24;

#[derive(Clone, Copy, Default)]
struct Bin {
    weight: f32,
    l: f32,
    c: f32,
    x: f32,
    y: f32,
}

/// The hues that make a poster recognisable, strongest first. Pixels vote for
/// their hue, weighted by chroma; near-black and near-white pixels do not vote.
pub fn tints(pixels: &[u8], limit: usize) -> Vec<Rgb> {
    let mut bins = [Bin::default(); BINS];
    let total = pixels.len() / 4;

    for pixel in pixels.chunks_exact(4) {
        let Oklch { l, c, h } = Oklch::from_rgb([pixel[0], pixel[1], pixel[2]]);
        if c < 0.04 || !(0.16..=0.96).contains(&l) {
            continue;
        }
        let weight = c * (std::f32::consts::PI * l).sin();
        let bin = &mut bins[(h / 360.0 * BINS as f32) as usize % BINS];
        let (sin, cos) = h.to_radians().sin_cos();
        bin.weight += weight;
        bin.l += l * weight;
        bin.c += c * weight;
        bin.x += cos * weight;
        bin.y += sin * weight;
    }

    let mut strong: Vec<Bin> = bins.into_iter().filter(|bin| bin.weight > total as f32 * 0.0008).collect();
    strong.sort_by(|a, b| b.weight.total_cmp(&a.weight));

    let mut picked: Vec<Oklch> = Vec::with_capacity(limit);
    for bin in strong {
        let colour = Oklch {
            // Bright enough to read on black, still clearly a colour.
            l: (bin.l / bin.weight).clamp(0.66, 0.82),
            c: (bin.c / bin.weight * 1.35).clamp(0.12, 0.23),
            h: bin.y.atan2(bin.x).to_degrees().rem_euclid(360.0),
        };
        let distinct = picked.iter().all(|other| ((colour.h - other.h + 540.0) % 360.0 - 180.0).abs() > 28.0);
        if distinct {
            picked.push(colour);
        }
        if picked.len() == limit {
            break;
        }
    }
    picked.into_iter().map(Oklch::to_rgb).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_the_loud_colour_on_a_mostly_black_poster() {
        let mut pixels = [4u8, 4, 6, 255].repeat(80);
        pixels.extend([220u8, 30, 40, 255].repeat(20));
        let hue = Oklch::from_rgb(tints(&pixels, 5)[0]).h;
        assert!(hue.min(360.0 - hue) < 40.0, "expected red, got hue {hue}");
    }

    #[test]
    fn finds_nothing_in_black_and_white() {
        assert!(tints(&[140u8, 140, 140, 255].repeat(100), 5).is_empty());
    }
}
