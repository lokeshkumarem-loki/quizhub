# Project Master Prompt: Quiz Management System

Act as a senior full-stack developer. Build a complete, professional Quiz Management System with an Admin Panel and User Panel.

The application should be simple to use, responsive, maintainable and suitable for deployment.

## 1. Technology Stack

### Frontend
- HTML5
- CSS3
- Vanilla JavaScript (ES6+)
- Bootstrap 5 (optional)
- Lucide Icons

Do not use React, Angular, Vue or other frontend frameworks.

### Backend
- Node.js
- Express.js
- REST API architecture
- MongoDB Node.js Driver or Mongoose
- JWT authentication
- bcrypt for password hashing

### Database
- MongoDB Atlas (remote cloud database)

### Deployment
- Frontend: Netlify
- Backend: Render or Railway
- Database: MongoDB Atlas

## 2. Application Roles

There are only two roles:

1. Admin
2. User

Implement role-based access control. Users must not be able to access admin pages or admin API endpoints.

## 3. Authentication

### Admin Login
- Admin logs in using username and password.
- Store passwords as secure bcrypt hashes.
- Implement JWT-based authentication.
- Protect admin routes using authentication and role middleware.
- Create an initial admin account through a database seed script or environment configuration.

### User Login
Users log in using:
- Unique username
- Full name

Requirements:
- Validate user details against MongoDB.
- Only active users can log in.
- Users cannot choose their own role.
- Return an authenticated session or JWT after successful validation.

Important: Username and full-name matching is identity verification only, not secure authentication. Anyone who knows these details may impersonate a user. Keep this simple login option for the casual quiz application, but structure the system so password or PIN authentication can be added later.

## 4. Admin Panel

Create a professional dashboard with the following modules.

### Dashboard
Display:
- Total users
- Active users
- Total quizzes
- Published quizzes
- Total quiz attempts
- Average scores
- Recent quiz activity

### User Management
Admin can:
- Create users.
- Edit user details.
- Activate or deactivate users.
- Delete users when appropriate.
- Search users.
- Filter users by status.
- View individual user quiz history.

User fields:
- Full name
- Username
- Role
- Status
- Created date

Ensure usernames are unique.

### Quiz Management
Admin can:
- Create quizzes.
- Edit quizzes.
- Delete quizzes.
- Publish quizzes.
- Close quizzes.
- View quiz details.

Quiz fields:
- Title
- Description
- Category
- Duration in minutes
- Start date and time
- End date and time
- Maximum attempts
- Total marks
- Passing percentage
- Status (Draft, Published, Closed)

### Question Management
Admin can:
- Add questions.
- Edit questions.
- Delete questions.
- Add multiple-choice options.
- Select the correct answer.
- Set marks per question.
- Add optional explanations.
- Reorder questions.

Each question should have:
- Question text
- Four answer options by default
- Correct option
- Marks
- Explanation
- Display order

Allow adding more or fewer than four options if needed.

### Results Management
Admin can:
- View all quiz attempts.
- View individual user results.
- Filter by quiz and user.
- View obtained marks.
- View percentage.
- View completion time.
- Export results to CSV.

### Leaderboard
Display:
- First place
- Second place
- Third place
- Complete leaderboard
- User name
- Quiz name
- Score
- Percentage
- Completion time

Ranking rules:
- Highest score ranks first.
- If scores are equal, shorter completion time ranks first.
- Handle exact ties consistently.

## 5. User Panel

### User Dashboard
Display:
- Welcome message
- Available quizzes
- Completed quizzes
- Pending quizzes
- Recent results
- Personal statistics

### Available Quizzes
Display:
- Quiz title
- Description
- Duration
- Total marks
- Number of questions
- Availability
- Start Quiz button

Only show quizzes that are published and currently available.

### Quiz Interface
Create a clean and distraction-free quiz interface.

Features:
- Display one question at a time.
- Previous and Next navigation.
- Question number indicator.
- Question navigation palette.
- Mark question for review.
- Display selected answer.
- Countdown timer.
- Submit quiz button.
- Confirmation before final submission.

### Timer
- Start timer when an attempt begins.
- Save start time and expiry time in MongoDB.
- Timer must continue correctly after page refresh.
- Automatically submit when time expires.
- Prevent submissions after expiry.
- Backend must validate expiry time.

### Quiz Result
After submission, display:
- Obtained marks
- Total marks
- Percentage
- Correct answers
- Incorrect answers
- Unanswered questions
- Completion time
- Pass or fail status

Allow users to view their previous attempts.

## 6. Independent Question and Option Randomization

This is an important requirement.

Every user attempt must receive an independently randomized question order and answer-option order.

### Question Randomization
- Shuffle questions separately for every attempt.
- Use the Fisher-Yates shuffle algorithm.
- Different users should receive different question orders when possible.
- Do not assume randomization guarantees a unique permutation.

### Answer Option Randomization
- Shuffle answer options independently for every question and attempt.
- Correct answers must remain correct after shuffling.
- Use stable option IDs instead of relying on A, B, C or D positions.

### Persist Randomized Order

When an attempt starts:

1. Fetch the quiz questions from MongoDB.
2. Generate a randomized question order.
3. Generate a randomized option order for every question.
4. Save both orders in MongoDB against the attempt.
5. Return the saved order to the frontend.

When a user refreshes the page:
- Fetch the existing attempt.
- Restore the same question order.
- Restore the same option order.
- Restore previously selected answers.
- Never shuffle again for an existing attempt.

Answers must always be stored using stable question IDs and option IDs, never display positions.

## 7. MongoDB Atlas Database Structure

Create the following collections.

### users

Fields:
- _id
- fullName
- username (unique)
- passwordHash (optional for future user password authentication)
- role (admin/user)
- isActive
- createdAt
- updatedAt

### quizzes

Fields:
- _id
- title
- description
- category
- durationMinutes
- startAt
- endAt
- maxAttempts
- passingPercentage
- status
- createdBy
- createdAt
- updatedAt

### questions

Fields:
- _id
- quizId
- questionText
- options (array of objects containing stable option IDs and text)
- correctOptionId
- marks
- explanation
- position
- createdAt
- updatedAt

### quizAttempts

Fields:
- _id
- userId
- quizId
- questionOrder (array of question IDs)
- optionOrder (map of question IDs to option ID arrays)
- startedAt
- expiresAt
- submittedAt
- status
- totalMarks
- obtainedMarks
- percentage

### attemptAnswers

Fields:
- _id
- attemptId
- userId
- quizId
- questionId
- selectedOptionId
- isCorrect
- marksAwarded
- updatedAt

Create a unique compound index on attemptId and questionId to prevent duplicate answer records.

### results

Fields:
- _id
- attemptId
- userId
- quizId
- obtainedMarks
- totalMarks
- percentage
- completionTimeSeconds
- status
- submittedAt

Create appropriate indexes for:
- Unique usernames.
- Quiz status and availability.
- Questions by quizId and position.
- Attempts by userId and quizId.
- Results by quizId and score.
- Results by userId and submittedAt.

Use MongoDB ObjectId references consistently. Add validation and appropriate indexes. Prevent duplicate attempts when the configured attempt limit has been reached.

## 8. Node.js Backend Structure

Use a modular Express.js architecture.

Suggested structure:

quiz-management/
│
├── frontend/
│   ├── index.html
│   ├── admin/
│   ├── user/
│   └── assets/
│       ├── css/
│       ├── js/
│       └── images/
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── database.js
│   │   ├── models/
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── middleware/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── app.js
│   │   └── server.js
│   ├── scripts/
│   │   └── setup-database.js
│   ├── package.json
│   └── .env.example
│
├── README.md
└── .gitignore

## 9. REST API Endpoints

### Authentication
- POST /api/auth/admin/login
- POST /api/auth/user/login
- POST /api/auth/logout
- GET /api/auth/me

### Users
- GET /api/users
- POST /api/users
- GET /api/users/:id
- PUT /api/users/:id
- DELETE /api/users/:id

### Quizzes
- GET /api/quizzes
- POST /api/quizzes
- GET /api/quizzes/:id
- PUT /api/quizzes/:id
- DELETE /api/quizzes/:id
- PATCH /api/quizzes/:id/status

### Questions
- GET /api/quizzes/:id/questions
- POST /api/quizzes/:id/questions
- PUT /api/questions/:id
- DELETE /api/questions/:id

### Quiz Attempts
- POST /api/attempts/start
- GET /api/attempts/:id
- POST /api/attempts/:id/answers
- POST /api/attempts/:id/submit

### Results
- GET /api/results
- GET /api/results/:id
- GET /api/users/:id/results
- GET /api/leaderboard

Implement proper request validation, authorization, error handling and consistent API responses.

## 10. Backend Scoring and Security

- Never send correct answers to the user before submission.
- Calculate scores on the backend.
- Validate selected option IDs against the original questions.
- Validate attempt ownership.
- Validate quiz availability and attempt limits.
- Validate expiry time on every answer save and submission.
- Prevent duplicate submissions.
- Use server timestamps.
- Use MongoDB transactions where appropriate and supported by the Atlas deployment configuration.
- Never expose MongoDB connection credentials in frontend code.
- Store MONGODB_URI in backend environment variables.
- Use environment-specific configuration.
- Configure CORS for the deployed frontend domain.
- Use rate limiting and input validation.
- Sanitize and validate incoming data.
- Use secure JWT configuration and expiration.
- Do not return password hashes or correct answers in public API responses.

## 11. UI Design

Create a modern SaaS-style dashboard.

Design direction:
- Clean and minimal.
- Professional appearance.
- Responsive desktop, tablet and mobile layouts.
- Sidebar navigation for Admin.
- Simple navigation for Users.
- Cards and data tables.
- Clear forms.
- Modern buttons.
- Toast notifications.
- Loading states.
- Empty states.
- Error messages.
- Confirmation dialogs.

Suggested color palette:
- Primary: #4F46E5
- Secondary: #6366F1
- Background: #F8FAFC
- Surface: #FFFFFF
- Main Text: #0F172A
- Muted Text: #64748B
- Success: #16A34A
- Danger: #DC2626
- Border: #E2E8F0

Use Inter as the primary font.

## 12. MongoDB Atlas Setup Automation

Create a database initialization script:

backend/scripts/setup-database.js

The script should:

1. Connect to the configured MongoDB Atlas cluster using MONGODB_URI.
2. Select the database using MONGODB_DB_NAME.
3. Create the required collections.
4. Create the necessary indexes.
5. Create the initial admin account with a hashed password.
6. Create a sample quiz.
7. Create sample questions.
8. Report successful setup.
9. Avoid duplicating initial data when executed again.
10. Close the database connection after completion.

Important: MongoDB automatically creates collections when documents are first inserted. Use explicit collection creation where appropriate, and make the setup script safe to run repeatedly.

Also provide:
- MongoDB schema/model definitions.
- Index configuration.
- Environment variable documentation.
- Database initialization instructions.

## 13. Environment Configuration

Create backend/.env.example:

PORT=5000
NODE_ENV=development
MONGODB_URI=your_mongodb_atlas_connection_string
MONGODB_DB_NAME=quiz_management
JWT_SECRET=replace_with_a_secure_random_secret
JWT_EXPIRES_IN=1d
FRONTEND_URL=http://localhost:5500
ADMIN_USERNAME=admin
ADMIN_PASSWORD=change_this_password

Never commit the actual .env file.

## 14. Deployment

### Frontend
Deploy the frontend directory to Netlify.

### Backend
Deploy the Express backend to Render or Railway.

### Database
Use MongoDB Atlas as the remote database.

Document:
- How to create a MongoDB Atlas cluster.
- How to create a database user.
- How to configure network access.
- How to obtain the connection string.
- How to configure backend environment variables.
- How to connect the frontend to the backend API.
- How to configure CORS.
- How to deploy frontend and backend.
- How to initialize the database.

Use appropriate MongoDB Atlas network access restrictions. Do not expose database credentials or use unrestricted network access unless absolutely required and the risks are explained.

## 15. Development Instructions

Build the application in manageable phases.

Phase 1: Project setup and MongoDB Atlas configuration.

Phase 2: Backend architecture, database connection and authentication.

Phase 3: Admin dashboard and user management.

Phase 4: Quiz creation and question management.

Phase 5: User dashboard and quiz-taking interface.

Phase 6: Independent question and option randomization.

Phase 7: Timer, submission and backend scoring.

Phase 8: Results and leaderboard.

Phase 9: Testing and deployment.

Do not skip features or provide placeholder functionality.

Generate complete, working code for every file. Ensure frontend API calls match the actual backend endpoints.

Before considering the project complete, test the complete workflow:

1. Admin logs in.
2. Admin creates users.
3. Admin creates a quiz.
4. Admin adds questions and correct answers.
5. Admin publishes the quiz.
6. Users log in.
7. Users start the quiz.
8. Each attempt receives its own saved randomized question and option order.
9. Users submit answers.
10. Backend calculates scores.
11. Admin views results.
12. Users view their results and leaderboard.

Start by creating the complete project structure, MongoDB connection, environment files and database initialization script. Then implement the application phase by phase.