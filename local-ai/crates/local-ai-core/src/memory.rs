use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;

pub const MEBIBYTE: usize = 1024 * 1024;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MemoryBudgetError {
    ZeroReservation,
    BudgetExceeded,
}

#[derive(Debug)]
struct BudgetInner {
    limit: usize,
    used: AtomicUsize,
}

/// A thread-safe accounting budget. It does not replace OS memory reporting;
/// callers must reserve before allocating engine-owned buffers.
#[derive(Debug, Clone)]
pub struct MemoryBudget {
    inner: Arc<BudgetInner>,
}

impl MemoryBudget {
    pub fn new(limit_bytes: usize) -> Self {
        Self {
            inner: Arc::new(BudgetInner {
                limit: limit_bytes,
                used: AtomicUsize::new(0),
            }),
        }
    }

    pub fn limit_bytes(&self) -> usize {
        self.inner.limit
    }

    pub fn used_bytes(&self) -> usize {
        self.inner.used.load(Ordering::Acquire)
    }

    pub fn available_bytes(&self) -> usize {
        self.limit_bytes().saturating_sub(self.used_bytes())
    }

    pub fn try_reserve(&self, bytes: usize) -> Result<MemoryReservation, MemoryBudgetError> {
        if bytes == 0 {
            return Err(MemoryBudgetError::ZeroReservation);
        }

        let mut current = self.inner.used.load(Ordering::Relaxed);
        loop {
            let next = current
                .checked_add(bytes)
                .ok_or(MemoryBudgetError::BudgetExceeded)?;
            if next > self.inner.limit {
                return Err(MemoryBudgetError::BudgetExceeded);
            }
            match self.inner.used.compare_exchange_weak(
                current,
                next,
                Ordering::AcqRel,
                Ordering::Relaxed,
            ) {
                Ok(_) => {
                    return Ok(MemoryReservation {
                        inner: Arc::clone(&self.inner),
                        bytes,
                    });
                }
                Err(actual) => current = actual,
            }
        }
    }
}

/// Releases its reservation automatically when dropped.
#[derive(Debug)]
pub struct MemoryReservation {
    inner: Arc<BudgetInner>,
    bytes: usize,
}

impl MemoryReservation {
    pub fn bytes(&self) -> usize {
        self.bytes
    }
}

impl Drop for MemoryReservation {
    fn drop(&mut self) {
        self.inner.used.fetch_sub(self.bytes, Ordering::AcqRel);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reservations_are_bounded_and_released() {
        let budget = MemoryBudget::new(100);
        let reservation = budget.try_reserve(70).unwrap();
        assert_eq!(budget.used_bytes(), 70);
        assert_eq!(
            budget.try_reserve(31).unwrap_err(),
            MemoryBudgetError::BudgetExceeded
        );
        drop(reservation);
        assert_eq!(budget.available_bytes(), 100);
    }

    #[test]
    fn cloned_budgets_share_accounting() {
        let budget = MemoryBudget::new(64);
        let other = budget.clone();
        let _reservation = other.try_reserve(32).unwrap();
        assert_eq!(budget.used_bytes(), 32);
    }
}
