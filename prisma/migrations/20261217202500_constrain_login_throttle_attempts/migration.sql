ALTER TABLE "LoginThrottle"
ADD CONSTRAINT "LoginThrottle_attempts_nonnegative_check"
CHECK ("attempts" >= 0);
