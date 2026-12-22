use std::collections::HashSet;

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub enum Priority {
    Background,
    Normal,
    Interactive,
    Critical,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ScheduledTask {
    pub id: u64,
    pub priority: Priority,
    sequence: u64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SchedulerError {
    QueueFull,
    DuplicateTaskId,
    ZeroConcurrency,
    ZeroQueueCapacity,
}

#[derive(Debug)]
pub struct Scheduler {
    max_concurrent: usize,
    max_queued: usize,
    next_sequence: u64,
    pending: Vec<ScheduledTask>,
    active: HashSet<u64>,
}

impl Scheduler {
    pub fn new(max_concurrent: usize, max_queued: usize) -> Result<Self, SchedulerError> {
        if max_concurrent == 0 {
            return Err(SchedulerError::ZeroConcurrency);
        }
        if max_queued == 0 {
            return Err(SchedulerError::ZeroQueueCapacity);
        }
        Ok(Self {
            max_concurrent,
            max_queued,
            next_sequence: 0,
            pending: Vec::with_capacity(max_queued),
            active: HashSet::with_capacity(max_concurrent),
        })
    }

    pub fn enqueue(&mut self, id: u64, priority: Priority) -> Result<(), SchedulerError> {
        if self.active.contains(&id) || self.pending.iter().any(|task| task.id == id) {
            return Err(SchedulerError::DuplicateTaskId);
        }
        if self.pending.len() >= self.max_queued {
            return Err(SchedulerError::QueueFull);
        }
        let task = ScheduledTask {
            id,
            priority,
            sequence: self.next_sequence,
        };
        self.next_sequence = self.next_sequence.wrapping_add(1);
        self.pending.push(task);
        Ok(())
    }

    /// Starts the highest-priority task, preserving FIFO order within a priority.
    pub fn start_next(&mut self) -> Option<ScheduledTask> {
        if self.active.len() >= self.max_concurrent || self.pending.is_empty() {
            return None;
        }
        let index = self
            .pending
            .iter()
            .enumerate()
            .max_by(|(_, a), (_, b)| {
                a.priority
                    .cmp(&b.priority)
                    .then_with(|| b.sequence.cmp(&a.sequence))
            })?
            .0;
        let task = self.pending.swap_remove(index);
        self.active.insert(task.id);
        Some(task)
    }

    /// Marks a running task complete. Returns false for an unknown task.
    pub fn complete(&mut self, id: u64) -> bool {
        self.active.remove(&id)
    }

    /// Cancels a task that has not started yet.
    pub fn cancel_pending(&mut self, id: u64) -> bool {
        if let Some(index) = self.pending.iter().position(|task| task.id == id) {
            self.pending.swap_remove(index);
            true
        } else {
            false
        }
    }

    pub fn pending_len(&self) -> usize {
        self.pending.len()
    }

    pub fn active_len(&self) -> usize {
        self.active.len()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn prioritizes_interactive_work_and_limits_concurrency() {
        let mut scheduler = Scheduler::new(1, 4).unwrap();
        scheduler.enqueue(1, Priority::Background).unwrap();
        scheduler.enqueue(2, Priority::Interactive).unwrap();
        assert_eq!(scheduler.start_next().unwrap().id, 2);
        assert!(scheduler.start_next().is_none());
        assert!(scheduler.complete(2));
        assert_eq!(scheduler.start_next().unwrap().id, 1);
    }

    #[test]
    fn rejects_overflow_and_duplicate_ids() {
        let mut scheduler = Scheduler::new(1, 1).unwrap();
        scheduler.enqueue(1, Priority::Normal).unwrap();
        assert_eq!(
            scheduler.enqueue(1, Priority::Critical),
            Err(SchedulerError::DuplicateTaskId)
        );
        assert_eq!(
            scheduler.enqueue(2, Priority::Normal),
            Err(SchedulerError::QueueFull)
        );
    }
}
