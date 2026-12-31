-- Technicians can log time on an order. The new kind is added on its own, before anything uses it.
alter type public.log_kind add value if not exists 'hours';
