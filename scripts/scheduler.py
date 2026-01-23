"""
Scheduler for Gmail Delay Processor
Runs the processor daily at specified time

Usage:
    python scheduler.py

Requirements:
    pip install schedule
"""

import schedule
import time
import logging
import sys
from datetime import datetime
from pathlib import Path

# Add current directory to path
sys.path.insert(0, str(Path(__file__).parent))

try:
    from gmail_delay_processor_pandas import process_delay_reports
except ImportError as e:
    print(f"❌ Error importing processor: {e}")
    print("Make sure gmail_delay_processor_pandas.py is in the same directory")
    sys.exit(1)

# Setup logging
log_dir = Path(__file__).parent / 'logs'
log_dir.mkdir(exist_ok=True)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler(log_dir / 'scheduler.log'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)


def run_processor():
    """Run the delay report processor"""
    logger.info("=" * 60)
    logger.info("🚀 Starting scheduled delay report processing...")
    logger.info(f"⏰ Time: {datetime.now()}")
    
    try:
        process_delay_reports()
        logger.info("✅ Scheduled processing completed successfully")
        return True
    except Exception as e:
        logger.error(f"❌ Error during scheduled processing: {e}", exc_info=True)
        # Don't raise - allow scheduler to continue
        return False
    finally:
        logger.info("=" * 60)


def main():
    """Main scheduler loop"""
    # Schedule the job
    # Run daily at 9:00 AM
    schedule.every().day.at("09:00").do(run_processor)
    
    # Alternative schedules (uncomment to use):
    # schedule.every().day.at("09:00").do(run_processor)  # 9 AM
    # schedule.every().day.at("18:00").do(run_processor)  # 6 PM
    # schedule.every(6).hours.do(run_processor)  # Every 6 hours
    # schedule.every().monday.at("09:00").do(run_processor)  # Every Monday
    
    logger.info("📅 Scheduler started")
    logger.info("⏰ Scheduled runs: Daily at 09:00 AM")
    logger.info("Press Ctrl+C to stop")
    logger.info("")
    
    # Show next run time
    next_run = schedule.next_run()
    if next_run:
        logger.info(f"⏭️  Next run: {next_run}")
    logger.info("")
    
    # Keep the script running
    try:
        while True:
            schedule.run_pending()
            time.sleep(60)  # Check every minute
            
            # Log next run time every hour
            if datetime.now().minute == 0:
                next_run = schedule.next_run()
                if next_run:
                    logger.info(f"⏭️  Next scheduled run: {next_run}")
    
    except KeyboardInterrupt:
        logger.info("")
        logger.info("🛑 Scheduler stopped by user")
        logger.info("Goodbye!")
        sys.exit(0)
    except Exception as e:
        logger.error(f"❌ Fatal error in scheduler: {e}", exc_info=True)
        sys.exit(1)


if __name__ == "__main__":
    main()
