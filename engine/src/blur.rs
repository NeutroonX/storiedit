/// Three box blurs in a row, which the eye cannot tell from a Gaussian. The
/// cost does not depend on the radius.
pub fn blur(pixels: &mut [u8], width: usize, height: usize, radius: usize) {
    if radius == 0 || width == 0 || height == 0 {
        return;
    }
    let mut spare = vec![0u8; pixels.len()];
    for _ in 0..3 {
        // Each pass blurs rows and writes them out as columns, so memory is always read in order.
        pass(pixels, &mut spare, width, height, radius);
        pass(&spare, pixels, height, width, radius);
    }
}

fn pass(from: &[u8], to: &mut [u8], width: usize, height: usize, radius: usize) {
    let radius = radius.min(width.saturating_sub(1));
    let span = (radius * 2 + 1) as u32;
    // Fixed-point reciprocal: one multiplication in place of a division per channel.
    // Thirty-two places keep even the widest blur from drifting brighter or darker.
    let scale = (1u64 << 32) / u64::from(span) + 1;
    for y in 0..height {
        let row = &from[y * width * 4..(y + 1) * width * 4];
        let at = |x: usize, c: usize| u32::from(row[x.min(width - 1) * 4 + c]);
        let mut sum = [0u32; 4];
        for (c, sum) in sum.iter_mut().enumerate() {
            *sum = at(0, c) * (radius as u32 + 1) + (1..=radius).map(|x| at(x, c)).sum::<u32>();
        }
        for x in 0..width {
            let out = (x * height + y) * 4;
            for (c, sum) in sum.iter_mut().enumerate() {
                to[out + c] = ((u64::from(*sum + span / 2) * scale) >> 32).min(255) as u8;
                *sum = *sum + at(x + radius + 1, c) - at(x.saturating_sub(radius), c);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn leaves_a_flat_picture_flat() {
        let mut pixels = [200u8, 100, 50, 255].repeat(30 * 20);
        blur(&mut pixels, 30, 20, 9);
        assert!(pixels.chunks_exact(4).all(|p| p[0].abs_diff(200) <= 1 && p[1].abs_diff(100) <= 1 && p[3] >= 254));
    }

    #[test]
    fn keeps_its_brightness_at_the_widest() {
        let mut pixels = [201u8, 100, 50, 255].repeat(900 * 4);
        blur(&mut pixels, 900, 4, 270);
        assert!(pixels.chunks_exact(4).all(|p| p == [201, 100, 50, 255]));
    }

    #[test]
    fn spreads_a_point_evenly() {
        let mut pixels = [0u8, 0, 0, 255].repeat(41 * 41);
        pixels[(20 * 41 + 20) * 4] = 255;
        pixels[(20 * 41 + 21) * 4] = 255;
        pixels[(21 * 41 + 20) * 4] = 255;
        pixels[(21 * 41 + 21) * 4] = 255;
        blur(&mut pixels, 41, 41, 1);
        let red = |x: usize, y: usize| pixels[(y * 41 + x) * 4];
        assert!(red(20, 20) > red(18, 20));
        assert_eq!(red(18, 20), red(20, 18));
        assert_eq!(red(5, 5), 0);
    }
}
