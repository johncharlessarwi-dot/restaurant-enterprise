# Database backup and restore

The COSTECH proposal requires a daily backup held on a second device. Use a host with PostgreSQL client tools installed and a restricted service account.

## Daily backup

Set DATABASE_URL in the host environment (never in Git), then run:

    BACKUP_DIR=/var/backups/restaurant-rms BACKUP_RETENTION_DAYS=14 bash scripts/backup-postgres.sh

Schedule it once per day with cron, for example at 01:30 UTC:

    30 1 * * * cd /opt/restaurant-enterprise && BACKUP_DIR=/var/backups/restaurant-rms bash scripts/backup-postgres.sh >> /var/log/restaurant-rms-backup.log 2>&1

For a second device, configure BACKUP_RSYNC_TARGET to a restricted SSH destination. Protect the destination, restrict SSH keys, and monitor backup exit status and available disk space. The script writes a SHA-256 checksum and retains the configured number of days.

## Restore drill

1. Create an isolated, empty PostgreSQL database; never test restore over the live pilot database.
2. Verify the checksum with sha256sum -c.
3. Decompress the backup to a temporary file and restore with pg_restore into the isolated database.
4. Run Prisma schema checks and application smoke tests against the restored database.
5. Record the backup timestamp, restore duration, row counts and test result.

A backup is not accepted as reliable until a restore drill succeeds. The application repository does not contain live database credentials or backup data. Configure and test the schedule on the actual pilot host before go-live.
