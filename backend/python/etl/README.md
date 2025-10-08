# Restaurant Finder - ETL Pipeline

Comprehensive ETL pipeline for corroborating restaurant data from multiple sources and loading into Supabase.

## 🏗️ Architecture Overview

### Data Flow

```
CSV Sources → Data Loaders → Data Cleaning → Data Matching → Supabase Upload
    ↓             ↓              ↓               ↓              ↓
  4 CSVs      Pydantic      Standardize     Corroborate    PostgreSQL
            Validation      Addresses         Data         + PostGIS
```

### Components

1. **models.py** - Pydantic data models with validation
2. **data_loaders.py** - CSV parsers for each data source
3. **data_cleaner.py** - Address/name standardization and fuzzy matching
4. **data_matcher.py** - Core corroboration engine
5. **supabase_client.py** - Database integration layer
6. **pipeline.py** - Main ETL orchestrator
7. **schema.sql** - Complete Supabase database schema

## 📊 Data Sources

| Source             | Records            | Key Fields                                |
| ------------------ | ------------------ | ----------------------------------------- |
| Business Registry  | ~8,000             | Name, Address, NAICS, Coordinates         |
| Alcohol Permits    | ~500               | License #, DBA, Address, Status           |
| Building Permits   | ~3,700             | Permit #, Address, Coordinates, Valuation |
| Health Inspections | ~15,000 (filtered) | Facility, Address, Grade                  |

**Note**: Health inspections are filtered to:

1. Restaurant-like facilities only (excludes apartments, schools, etc.) - 87% reduction
2. One inspection per unique facility (most recent) - removes duplicates

## 🔄 Matching Strategy

### Primary Matching Keys

1. **Address** (80% threshold) + **ZIP Code** (exact)
2. **Business Name** (70% threshold) - fuzzy matching
3. **Coordinates** (<100m proximity)

### Confidence Scoring (0-100)

- **40 points**: Number of data sources (10 per source, max 4)
- **20 points**: Has verified coordinates
- **15 points**: Has alcohol license
- **15 points**: Has building permit
- **10 points**: Recent data (<2 years)

## 🚀 Quick Start

### 1. Setup Database

Run `schema.sql` in your Supabase SQL editor:

```sql
-- Creates tables, indexes, views, and triggers
-- Enables PostGIS for spatial queries
-- Sets up Row Level Security
```

### 2. Install Dependencies

```bash
cd backend/python
pip install -r requirements.txt
```

### 3. Configure Environment

```bash
cp etl/.env.example etl/.env
# Edit .env with your Supabase credentials
```

### 4. Run Pipeline

**Test Mode** (processes 100 records, no upload):

```bash
cd etl
python pipeline.py --test
```

**Full Run** (processes all data):

```bash
python pipeline.py
```

**Clear and Reload**:

```bash
python pipeline.py --clear
# Type 'yes' to confirm
```

## 📁 File Structure

```
etl/
├── models.py              # Pydantic models
├── data_loaders.py        # CSV loaders
├── data_cleaner.py        # Standardization utilities
├── data_matcher.py        # Matching engine
├── supabase_client.py     # Database operations
├── pipeline.py            # Main orchestrator
├── schema.sql             # Database schema
├── .env.example           # Environment template
└── README.md              # This file
```

## 🎯 Usage Examples

### Basic Run

```bash
python pipeline.py --data-path /path/to/data
```

### Test with Sample Data

```bash
python pipeline.py --test
```

### Development Workflow

```bash
# 1. Test with small dataset
python pipeline.py --test

# 2. Review output and fix issues

# 3. Clear test data
python pipeline.py --clear

# 4. Run full pipeline
python pipeline.py
```

## 📊 Database Schema

### Main Tables

**restaurants**

- Core restaurant information
- 20+ fields including location, permits, licenses
- Confidence scoring and metadata

**restaurant_data_sources**

- Tracks which sources contributed to each restaurant
- Many-to-one relationship with restaurants
- Includes match confidence and matched fields

**Raw Data Tables**

- `alcohol_permits_raw`
- `building_permits_raw`
- `business_registry_raw`

### Views

- `high_confidence_restaurants` - Score >= 70
- `recent_restaurants` - Last 6 months
- `restaurants_with_alcohol` - Has alcohol license
- `restaurant_stats` - Summary statistics

## 🔍 Matching Details

### Address Standardization

```python
"123 N Main St" → "123 NORTH MAIN STREET"
"456 W. Sunset BLVD, Apt 2" → "456 WEST SUNSET BOULEVARD"
```

### Name Standardization

```python
"Joe's Pizza, Inc." → "JOES PIZZA"
"The Coffee House LLC" → "COFFEE HOUSE"
```

### Fuzzy Matching

Uses `rapidfuzz` library with multiple strategies:

- Ratio matching
- Partial ratio
- Token sort ratio
- Token set ratio

### Coordinate Matching

- Haversine formula for distance calculation
- Default threshold: 100 meters
- Handles missing coordinates gracefully

## 🔧 Configuration

### Environment Variables

```bash
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-service-role-key
```

### Matching Thresholds

Edit in `data_matcher.py`:

```python
DataMatcher(
    address_threshold=80.0,      # 0-100
    name_threshold=70.0,          # 0-100
    coordinate_threshold_meters=100.0
)
```

## 📈 Performance

### Expected Runtime

- **Test Mode (100 records)**: ~10 seconds
- **Full Run (~8,000 records)**: ~5-10 minutes

### Optimization Tips

1. Use batch_size parameter for large datasets
2. Create indexes on frequently queried fields
3. Use PostGIS for spatial queries
4. Enable query caching in Supabase

## 🐛 Troubleshooting

### Connection Errors

```bash
# Verify credentials
python -c "from supabase_client import SupabaseManager; SupabaseManager().test_connection()"
```

### Import Errors

```bash
# Ensure all dependencies installed
pip install -r requirements.txt
```

### Data Quality Issues

```bash
# Run in test mode to inspect sample output
python pipeline.py --test
```

### Missing Data

- Check CSV file paths in `data_loaders.py`
- Verify column names match expected format
- Review logs for parsing errors

## 🧪 Testing

### Unit Tests

```python
# Test data loaders
from data_loaders import AlcoholPermitLoader
loader = AlcoholPermitLoader(Path('.'))
permits = loader.load()
print(f"Loaded {len(permits)} permits")

# Test address matching
from data_cleaner import AddressCleaner
score = AddressCleaner.similarity("123 N Main St", "123 North Main Street")
print(f"Similarity: {score}%")
```

### Integration Test

```bash
# Run full pipeline in test mode
python pipeline.py --test
```

## 📚 API Reference

### Pipeline Methods

```python
pipeline = ETLPipeline(data_path='/path/to/data')
pipeline.run(test_mode=True)  # Run with test data
```

### Supabase Operations

```python
supabase = SupabaseManager()
supabase.insert_restaurants(restaurants, batch_size=100)
stats = supabase.get_stats()
```

### Data Matching

```python
matcher = DataMatcher(
    address_threshold=80.0,
    name_threshold=70.0
)
restaurants = matcher.match_records(
    alcohol_permits, building_permits,
    health_inspections, business_registry
)
```

## 🚀 Deployment

### Production Checklist

- [ ] Update Supabase credentials with service role key
- [ ] Enable Row Level Security policies
- [ ] Set up automated backups
- [ ] Configure monitoring and alerts
- [ ] Schedule regular ETL runs (e.g., weekly)
- [ ] Test rollback procedures

### Scheduled Runs

```bash
# Add to crontab for weekly runs
0 2 * * 0 cd /path/to/etl && python pipeline.py >> etl.log 2>&1
```

## 📞 Support

For issues or questions:

1. Check logs for error details
2. Review data quality in Supabase dashboard
3. Verify data sources are up to date
4. Test with `--test` flag first

## 🔄 Future Enhancements

- [ ] Add health inspection matching logic
- [ ] Implement incremental updates (delta loads)
- [ ] Add data quality reports
- [ ] Create monitoring dashboard
- [ ] Add email notifications
- [ ] Implement data versioning
- [ ] Add rollback capabilities
- [ ] Create data lineage tracking
