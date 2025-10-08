# 🚀 Restaurant Finder - LA Opening Tracker

A modern full-stack application for tracking upcoming restaurant openings in Los Angeles, designed to help identify POS sales opportunities.

## 🏗️ Architecture

**Backend:** FastAPI with Python  
**Frontend:** Next.js with TypeScript and shadcn/ui  
**Data Sources:** Restaurant permits, business registrations, and alcohol licenses

## ✨ Features

### 🔍 Restaurant Discovery

- Track upcoming restaurant openings with confidence scoring
- Filter by concept type, alcohol license status, and confidence level
- Search by restaurant name or address
- View detailed permit and license information

### 📊 Analytics Dashboard

- Statistics on total restaurants tracked
- High-confidence opportunities
- Recent additions and trends
- Alcohol license tracking

### 🏛️ Business Intelligence

- California SOS business entity search
- Automated lead research URL generation
- Detailed permit and construction information
- Alcohol license application tracking

### 🎨 Modern UI

- Clean, responsive design with shadcn/ui components
- Real-time search and filtering
- Pagination for large datasets
- Mobile-friendly interface

## 🚀 Quick Start

### 🌐 **READY TO DEPLOY?**

**See [DEPLOYMENT_SUMMARY.md](./DEPLOYMENT_SUMMARY.md) for deployment options!**

- **Quick Start:** [QUICK_START.md](./QUICK_START.md) - Deploy in 30 minutes for FREE
- **Full Guide:** [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) - All platform options
- **Cost Analysis:** [COST_BREAKDOWN.md](./COST_BREAKDOWN.md) - Platform comparison

**Recommended Stack:** Vercel (Frontend) + Railway (Backend) + Supabase (Database) = **$0-5/month**

---

### Local Development

### Prerequisites

- Python 3.8+
- Node.js 18+
- npm or yarn

### 1. Clone and Setup

```bash
git clone <repository-url>
cd restaurant-finder
```

### 2. Backend Setup

```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 3. Frontend Setup

```bash
cd frontend
npm install
```

### 4. Environment Configuration

Create `frontend/.env.local`:

```bash
NEXT_PUBLIC_API_URL=http://localhost:8000
```

### 5. Start the Application

```bash
# From the root directory
./start.sh
```

Or start services individually:

```bash
# Terminal 1 - Backend
cd backend && source venv/bin/activate && python main.py

# Terminal 2 - Frontend
cd frontend && npm run dev
```

### 6. Access the Application

- **Frontend:** http://localhost:3000
- **Backend API:** http://localhost:8000
- **API Documentation:** http://localhost:8000/docs

## 📁 Project Structure

```
restaurant-finder/
├── backend/                 # FastAPI backend
│   ├── main.py             # FastAPI application
│   ├── restaurant_tracker.py  # Core business logic
│   ├── agents/             # Web scraping agents
│   │   └── california_sos_search.py
│   ├── permits/            # Data files
│   │   ├── building/       # Building permits
│   │   └── alcohol/        # Alcohol licenses
│   ├── restaurants list/   # Restaurant data
│   └── requirements.txt    # Python dependencies
├── frontend/               # Next.js frontend
│   ├── src/
│   │   ├── app/           # Next.js app router
│   │   ├── components/    # React components
│   │   │   ├── ui/        # shadcn/ui components
│   │   │   ├── RestaurantCard.tsx
│   │   │   ├── FilterPanel.tsx
│   │   │   └── StatsDashboard.tsx
│   │   └── lib/           # Utilities and API client
│   ├── package.json       # Node.js dependencies
│   └── tailwind.config.ts # Tailwind configuration
├── start.sh               # Startup script
└── README.md              # This file
```

## 🔧 API Endpoints

### Restaurants

- `GET /api/restaurants` - List restaurants with filtering and pagination
- `GET /api/restaurants/{id}` - Get restaurant details
- `GET /api/stats` - Get application statistics

### Business Intelligence

- `POST /api/business-search` - Search California SOS for business entities
- `GET /api/lead-search-urls` - Generate lead research URLs

## 🎯 Key Improvements from Streamlit Version

### Technical Improvements

- **Performance:** Faster loading with API caching and pagination
- **Scalability:** Separated backend/frontend for better deployment options
- **Maintainability:** Clean separation of concerns and modern tech stack
- **Mobile-First:** Responsive design that works on all devices

### User Experience

- **Modern UI:** Clean, professional interface with shadcn/ui components
- **Better Navigation:** Intuitive filters and search functionality
- **Real-time Updates:** Live search and filtering without page reloads
- **Professional Feel:** Suitable for sales presentations and client demos

### Business Value

- **Sales-Focused:** Designed specifically for POS sales opportunities
- **Lead Generation:** Automated research URL generation
- **Confidence Scoring:** Clear indicators of opportunity quality
- **Comprehensive Data:** All permit, license, and business entity information

## 🛠️ Development

### Backend Development

```bash
cd backend
source venv/bin/activate
python main.py  # Runs with hot reload
```

### Frontend Development

```bash
cd frontend
npm run dev  # Runs with hot reload
```

### Testing

```bash
# Backend API test
cd backend && python test_api.py

# Frontend build test
cd frontend && npm run build
```

## 📊 Data Sources

- **Restaurant Registrations:** LA business registration data
- **Building Permits:** Construction and renovation permits
- **Alcohol Licenses:** ABC license applications and approvals
- **Business Entities:** California Secretary of State business filings

## 🔒 Security Notes

- No sensitive data is stored in the frontend
- API endpoints are CORS-protected
- Business searches use official California SOS website
- All external URLs are generated server-side

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

This project is for internal use and sales opportunity identification.

---

**Built with ❤️ for the POS sales team**
