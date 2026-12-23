//! Picture effects for the cards: grading, duotone, grain, blur and palette.
//!
//! Pictures are RGBA, eight bits a channel. The web worker writes one into
//! memory from `alloc`, calls an effect, and reads it back from the same place.

mod blur;
mod color;
mod grade;
mod palette;

pub use blur::blur;
pub use grade::{Grade, apply};
pub use palette::tints;

mod exports {
    use super::*;
    use std::slice;

    #[unsafe(no_mangle)]
    pub extern "C" fn alloc(len: usize) -> *mut u8 {
        Box::into_raw(vec![0u8; len].into_boxed_slice()).cast()
    }

    /// # Safety
    /// `ptr` and `len` must come from one earlier call to `alloc`.
    #[unsafe(no_mangle)]
    pub unsafe extern "C" fn dealloc(ptr: *mut u8, len: usize) {
        drop(unsafe { Box::from_raw(slice::from_raw_parts_mut(ptr, len)) });
    }

    /// # Safety
    /// `pixels` must hold `width * height * 4` bytes and `settings` must hold `Grade::LEN` floats.
    #[unsafe(no_mangle)]
    pub unsafe extern "C" fn grade(pixels: *mut u8, width: usize, height: usize, settings: *const f32) {
        let pixels = unsafe { slice::from_raw_parts_mut(pixels, width * height * 4) };
        let settings = unsafe { slice::from_raw_parts(settings, Grade::LEN) };
        apply(pixels, width, height, &Grade::from_slice(settings));
    }

    /// Writes up to `limit` colours as RGB triples to `out` and returns how many.
    ///
    /// # Safety
    /// `pixels` must hold `len` bytes and `out` must hold `limit * 3`.
    #[unsafe(no_mangle)]
    pub unsafe extern "C" fn palette(pixels: *const u8, len: usize, out: *mut u8, limit: usize) -> usize {
        let pixels = unsafe { slice::from_raw_parts(pixels, len) };
        let out = unsafe { slice::from_raw_parts_mut(out, limit * 3) };
        let found = tints(pixels, limit);
        for (slot, colour) in out.chunks_exact_mut(3).zip(&found) {
            slot.copy_from_slice(colour);
        }
        found.len()
    }
}
