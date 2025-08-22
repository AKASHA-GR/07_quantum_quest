# GitScribe Flow - Document Collaboration Platform

A modern document collaboration platform built with React, TypeScript, and Express.js.

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm
- Git

### Frontend (React + Vite)

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start development server:**
   ```bash
   npm run dev
   ```
   
   The frontend will be available at: http://localhost:8080

### Backend (Express.js API)

1. **Navigate to backend directory:**
   ```bash
   cd backend
   ```

2. **Install backend dependencies:**
   ```bash
   npm install
   ```

3. **Start backend server:**
   ```bash
   npm run dev
   ```
   
   The API will be available at: http://localhost:3000

## 🔧 Configuration

### Environment Variables

Create a `.env` file in the root directory:

```bash
# Backend API Configuration
VITE_API_BASE_URL=http://localhost:3000/api

# Use Mock API (set to 'true' to use mock data instead of real backend)
VITE_USE_MOCK_API=false

# Development Settings
VITE_DEV_MODE=true
VITE_LOG_LEVEL=debug
```

### Backend Environment

Create a `.env` file in the `backend` directory:

```bash
PORT=3000
FRONTEND_URL=http://localhost:8080
NODE_ENV=development
```

## 📁 Project Structure

```
gitscribe-flow-main/
├── src/                    # Frontend source code
│   ├── components/         # React components
│   ├── pages/             # Page components
│   ├── hooks/             # Custom React hooks
│   ├── services/          # API services
│   └── lib/               # Utility functions
├── backend/               # Backend API server
│   ├── server.js          # Express server
│   └── package.json       # Backend dependencies
├── public/                # Static assets
└── package.json           # Frontend dependencies
```

## 🌐 API Endpoints

### Documents
- `GET /api/documents` - Get all documents
- `GET /api/documents/:id` - Get document by ID
- `POST /api/documents` - Create new document
- `PUT /api/documents/:id` - Update document

### Reviews
- `GET /api/reviews` - Get all reviews
- `POST /api/reviews` - Create new review

### Comments
- `GET /api/documents/:documentId/comments` - Get comments for document
- `POST /api/documents/:documentId/comments` - Add comment to document

### Health Check
- `GET /api/health` - API status

## 🎯 Features

- **Document Management**: Create, edit, and organize documents
- **Collaborative Editing**: Real-time collaboration with multiple users
- **Review System**: Request and manage document reviews
- **Comment System**: Add comments and feedback to documents
- **Version Control**: Track document changes and history
- **Modern UI**: Built with shadcn/ui and Tailwind CSS

## 🛠️ Development

### Available Scripts

**Frontend:**
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

**Backend:**
- `npm run dev` - Start development server with nodemon
- `npm start` - Start production server

### Adding New Features

1. **Frontend Components**: Add new components in `src/components/`
2. **API Endpoints**: Add new routes in `backend/server.js`
3. **Data Types**: Update interfaces in `src/services/api.ts`
4. **Custom Hooks**: Create new hooks in `src/hooks/`

## 🚀 Deployment

### Frontend
```bash
npm run build
# Deploy the `dist` folder to your hosting service
```

### Backend
```bash
cd backend
npm install --production
npm start
# Deploy to your server or cloud platform
```

## 🔗 Technologies Used

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui
- **Backend**: Node.js, Express.js, CORS, Helmet
- **State Management**: React Query (TanStack Query)
- **Routing**: React Router DOM
- **UI Components**: Radix UI primitives

## 📝 License

MIT License - see LICENSE file for details.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📞 Support

For support and questions, please open an issue on GitHub.
