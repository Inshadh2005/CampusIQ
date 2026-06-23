-- ============================================================
-- CampusIQ Seed Data
-- Realistic sample data for development and testing
-- ============================================================

USE campusiq;

-- ============================================================
-- USERS (10 users: 1 admin, 2 mentors, 7 students)
-- Passwords are bcrypt hash of 'password123'
-- ============================================================
INSERT INTO users (id, email, password_hash, name, role, college, year, department, skills, email_verified) VALUES
('a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'admin@campusiq.com', '$2b$12$LQv3c1yqBo9SkvXS7QTJPOoG4F6TzZ5Y5EQfYRJb5JoH8nMPTKv2y', 'Admin User', 'admin', 'IIT Delhi', NULL, 'Computer Science', '["system-administration", "management"]', TRUE),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 'john.doe@university.edu', '$2b$12$LQv3c1yqBo9SkvXS7QTJPOoG4F6TzZ5Y5EQfYRJb5JoH8nMPTKv2y', 'John Doe', 'student', 'IIT Delhi', 3, 'Computer Science', '["python", "machine-learning", "react", "nodejs", "sql"]', TRUE),
('c3d4e5f6-a7b8-9012-cdef-123456789012', 'jane.smith@university.edu', '$2b$12$LQv3c1yqBo9SkvXS7QTJPOoG4F6TzZ5Y5EQfYRJb5JoH8nMPTKv2y', 'Jane Smith', 'student', 'IIT Bombay', 2, 'Electronics', '["embedded-systems", "c++", "verilog", "matlab", "pcb-design"]', TRUE),
('d4e5f6a7-b8c9-0123-defa-234567890123', 'alice.johnson@university.edu', '$2b$12$LQv3c1yqBo9SkvXS7QTJPOoG4F6TzZ5Y5EQfYRJb5JoH8nMPTKv2y', 'Alice Johnson', 'student', 'NIT Trichy', 4, 'Computer Science', '["java", "spring-boot", "aws", "docker", "kubernetes"]', TRUE),
('e5f6a7b8-c9d0-1234-efab-345678901234', 'bob.wilson@university.edu', '$2b$12$LQv3c1yqBo9SkvXS7QTJPOoG4F6TzZ5Y5EQfYRJb5JoH8nMPTKv2y', 'Bob Wilson', 'student', 'BITS Pilani', 3, 'Mechanical', '["autocad", "solidworks", "python", "fem-analysis", "3d-printing"]', TRUE),
('f6a7b8c9-d0e1-2345-fabc-456789012345', 'carol.davis@university.edu', '$2b$12$LQv3c1yqBo9SkvXS7QTJPOoG4F6TzZ5Y5EQfYRJb5JoH8nMPTKv2y', 'Carol Davis', 'student', 'IIT Delhi', 2, 'Data Science', '["python", "tensorflow", "pandas", "statistics", "tableau"]', TRUE),
('a7b8c9d0-e1f2-3456-abcd-567890123456', 'dave.brown@university.edu', '$2b$12$LQv3c1yqBo9SkvXS7QTJPOoG4F6TzZ5Y5EQfYRJb5JoH8nMPTKv2y', 'Dave Brown', 'student', 'IIT Madras', 1, 'Computer Science', '["html", "css", "javascript", "git"]', TRUE),
('b8c9d0e1-f2a3-4567-bcde-678901234567', 'emma.taylor@university.edu', '$2b$12$LQv3c1yqBo9SkvXS7QTJPOoG4F6TzZ5Y5EQfYRJb5JoH8nMPTKv2y', 'Emma Taylor', 'student', 'NIT Surathkal', 3, 'Information Technology', '["react", "typescript", "graphql", "mongodb", "firebase"]', TRUE),
('c9d0e1f2-a3b4-5678-cdef-789012345678', 'mentor.raj@industry.com', '$2b$12$LQv3c1yqBo9SkvXS7QTJPOoG4F6TzZ5Y5EQfYRJb5JoH8nMPTKv2y', 'Raj Patel', 'mentor', 'IIT Bombay', NULL, 'Computer Science', '["system-design", "distributed-systems", "golang", "aws", "leadership"]', TRUE),
('d0e1f2a3-b4c5-6789-defa-890123456789', 'mentor.priya@industry.com', '$2b$12$LQv3c1yqBo9SkvXS7QTJPOoG4F6TzZ5Y5EQfYRJb5JoH8nMPTKv2y', 'Priya Sharma', 'mentor', 'IIT Delhi', NULL, 'Data Science', '["machine-learning", "deep-learning", "mlops", "python", "research"]', TRUE);

-- ============================================================
-- JOBS (20 jobs across various companies and types)
-- ============================================================
INSERT INTO jobs (title, company, description, requirements, location, type, salary_range, url, posted_at) VALUES
('Software Engineer Intern', 'Google', 'Join Google''s engineering team to build scalable systems serving billions of users. Work on core infrastructure, search, or cloud products.', '["python", "java", "data-structures", "algorithms", "distributed-systems"]', 'Bangalore, India', 'internship', '80000-100000/month', 'https://careers.google.com/jobs/1', '2026-06-01 09:00:00'),
('Frontend Developer', 'Microsoft', 'Build modern web experiences for Microsoft 365. Work with React, TypeScript, and cutting-edge web technologies at scale.', '["react", "typescript", "css", "accessibility", "performance-optimization"]', 'Hyderabad, India', 'full-time', '1800000-2500000/year', 'https://careers.microsoft.com/jobs/2', '2026-06-05 10:00:00'),
('ML Engineer Intern', 'Amazon', 'Work on machine learning models for recommendation systems, NLP, and computer vision. Deploy models at Amazon scale.', '["python", "machine-learning", "tensorflow", "pytorch", "statistics"]', 'Bangalore, India', 'internship', '90000-120000/month', 'https://amazon.jobs/3', '2026-06-03 08:00:00'),
('Backend Developer', 'Flipkart', 'Design and develop microservices for India''s largest e-commerce platform. Handle millions of transactions daily.', '["java", "spring-boot", "mysql", "redis", "kafka"]', 'Bangalore, India', 'full-time', '2000000-3000000/year', 'https://flipkart.com/careers/4', '2026-06-02 11:00:00'),
('Data Analyst', 'Swiggy', 'Analyze food delivery patterns, user behavior, and business metrics. Build dashboards and drive data-informed decisions.', '["sql", "python", "tableau", "statistics", "excel"]', 'Bangalore, India', 'full-time', '1200000-1800000/year', 'https://swiggy.com/careers/5', '2026-06-04 09:30:00'),
('DevOps Engineer', 'Razorpay', 'Build and maintain CI/CD pipelines, container orchestration, and cloud infrastructure for fintech at scale.', '["docker", "kubernetes", "aws", "terraform", "linux", "python"]', 'Bangalore, India', 'full-time', '2200000-3200000/year', 'https://razorpay.com/careers/6', '2026-06-06 10:00:00'),
('iOS Developer Intern', 'PhonePe', 'Build beautiful, performant iOS applications for India''s leading digital payments platform.', '["swift", "ios", "uikit", "core-data", "restful-apis"]', 'Pune, India', 'internship', '60000-80000/month', 'https://phonepe.com/careers/7', '2026-06-07 09:00:00'),
('Full Stack Developer', 'Zomato', 'Build end-to-end features for food discovery and delivery. Work across the stack with modern technologies.', '["react", "nodejs", "python", "postgresql", "redis"]', 'Gurugram, India', 'full-time', '1600000-2400000/year', 'https://zomato.com/careers/8', '2026-06-08 11:30:00'),
('Research Intern - NLP', 'Microsoft Research', 'Work on cutting-edge NLP research. Publish papers and build prototypes for next-generation language understanding.', '["python", "nlp", "transformers", "pytorch", "research-methodology"]', 'Bangalore, India', 'internship', '100000-150000/month', 'https://msresearch.com/careers/9', '2026-06-09 08:00:00'),
('Product Engineer', 'Atlassian', 'Build collaboration tools used by millions of teams worldwide. Full ownership from design to deployment.', '["java", "react", "aws", "microservices", "agile"]', 'Bangalore, India', 'full-time', '2500000-3500000/year', 'https://atlassian.com/careers/10', '2026-06-10 10:00:00'),
('Embedded Systems Engineer', 'Qualcomm', 'Design firmware for next-gen mobile processors. Work on low-level system software and hardware interfaces.', '["c", "c++", "embedded-systems", "rtos", "arm-architecture"]', 'Hyderabad, India', 'full-time', '2000000-2800000/year', 'https://qualcomm.com/careers/11', '2026-06-01 09:00:00'),
('Cloud Engineer Intern', 'Oracle', 'Work on Oracle Cloud Infrastructure. Build scalable, reliable cloud services used globally.', '["linux", "networking", "python", "docker", "cloud-computing"]', 'Bangalore, India', 'internship', '70000-90000/month', 'https://oracle.com/careers/12', '2026-06-11 09:00:00'),
('AI/ML Researcher', 'DeepMind (Google)', 'Push the boundaries of artificial intelligence. Work on reinforcement learning, generative models, or safety.', '["python", "deep-learning", "mathematics", "research", "pytorch"]', 'Remote', 'full-time', '4000000-6000000/year', 'https://deepmind.com/careers/13', '2026-06-12 08:00:00'),
('Mobile Developer (React Native)', 'Cred', 'Build premium mobile experiences for India''s most trusted fintech app. Focus on performance and design.', '["react-native", "javascript", "typescript", "ios", "android"]', 'Bangalore, India', 'full-time', '2200000-3000000/year', 'https://cred.club/careers/14', '2026-06-13 10:00:00'),
('Security Engineer', 'Paytm', 'Protect millions of users and transactions. Build security infrastructure, detect threats, and respond to incidents.', '["cybersecurity", "python", "networking", "penetration-testing", "siem"]', 'Noida, India', 'full-time', '1800000-2600000/year', 'https://paytm.com/careers/15', '2026-06-14 09:00:00'),
('UI/UX Designer (Part-time)', 'Startup Studio', 'Design intuitive interfaces for early-stage startups. Work on multiple projects with creative freedom.', '["figma", "user-research", "prototyping", "design-systems", "accessibility"]', 'Remote', 'part-time', '40000-60000/month', 'https://startupstudio.com/careers/16', '2026-06-10 11:00:00'),
('Mechanical Design Intern', 'Tata Motors', 'Work on vehicle design and simulation. Apply FEM analysis and CAD modeling for next-gen vehicles.', '["solidworks", "ansys", "autocad", "fem-analysis", "gd&t"]', 'Pune, India', 'internship', '50000-70000/month', 'https://tatamotors.com/careers/17', '2026-06-08 09:00:00'),
('Data Engineer', 'Uber', 'Build data pipelines processing petabytes daily. Enable data-driven decisions across the organization.', '["python", "spark", "airflow", "sql", "aws", "kafka"]', 'Hyderabad, India', 'full-time', '2400000-3400000/year', 'https://uber.com/careers/18', '2026-06-15 10:00:00'),
('Technical Writer (Contract)', 'Freshworks', 'Create developer documentation, API references, and tutorials for SaaS products used globally.', '["technical-writing", "api-documentation", "markdown", "git", "developer-experience"]', 'Chennai, India', 'contract', '1000000-1500000/year', 'https://freshworks.com/careers/19', '2026-06-14 08:00:00'),
('Blockchain Developer', 'Polygon', 'Build scalable Layer 2 solutions for Ethereum. Work on smart contracts and protocol development.', '["solidity", "ethereum", "javascript", "cryptography", "distributed-systems"]', 'Remote', 'full-time', '3000000-5000000/year', 'https://polygon.technology/careers/20', '2026-06-13 09:00:00');

-- ============================================================
-- SUBJECTS (5 subjects for user John Doe)
-- ============================================================
INSERT INTO subjects (id, user_id, name, code, credits, semester, total_classes) VALUES
(1, 'b2c3d4e5-f6a7-8901-bcde-f12345678901', 'Data Structures & Algorithms', 'CS201', 4, 5, 42),
(2, 'b2c3d4e5-f6a7-8901-bcde-f12345678901', 'Machine Learning', 'CS301', 4, 5, 38),
(3, 'b2c3d4e5-f6a7-8901-bcde-f12345678901', 'Database Management Systems', 'CS202', 3, 5, 36),
(4, 'b2c3d4e5-f6a7-8901-bcde-f12345678901', 'Computer Networks', 'CS203', 3, 5, 40),
(5, 'b2c3d4e5-f6a7-8901-bcde-f12345678901', 'Operating Systems', 'CS204', 4, 5, 39);

-- ============================================================
-- ATTENDANCE RECORDS (Sample records for June 2026)
-- ============================================================
INSERT INTO attendance_records (user_id, subject_id, date, status) VALUES
-- DSA attendance
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 1, '2026-06-01', 'present'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 1, '2026-06-03', 'present'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 1, '2026-06-05', 'absent'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 1, '2026-06-08', 'present'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 1, '2026-06-10', 'present'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 1, '2026-06-12', 'present'),
-- ML attendance
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 2, '2026-06-02', 'present'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 2, '2026-06-04', 'present'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 2, '2026-06-06', 'absent'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 2, '2026-06-09', 'absent'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 2, '2026-06-11', 'present'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 2, '2026-06-13', 'present'),
-- DBMS attendance
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 3, '2026-06-01', 'present'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 3, '2026-06-04', 'present'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 3, '2026-06-08', 'present'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 3, '2026-06-11', 'absent'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 3, '2026-06-15', 'present'),
-- Networks attendance
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 4, '2026-06-02', 'present'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 4, '2026-06-05', 'present'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 4, '2026-06-09', 'present'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 4, '2026-06-12', 'present'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 4, '2026-06-16', 'present'),
-- OS attendance
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 5, '2026-06-03', 'present'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 5, '2026-06-06', 'absent'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 5, '2026-06-10', 'present'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 5, '2026-06-13', 'present'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 5, '2026-06-16', 'present');

-- ============================================================
-- TIMETABLE SLOTS (John Doe's schedule)
-- ============================================================
INSERT INTO timetable_slots (user_id, subject_id, day_of_week, start_time, end_time, room) VALUES
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 1, 'monday', '09:00:00', '10:00:00', 'LH-301'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 1, 'wednesday', '09:00:00', '10:00:00', 'LH-301'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 1, 'friday', '09:00:00', '10:00:00', 'LH-301'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 2, 'tuesday', '10:00:00', '11:30:00', 'LH-202'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 2, 'thursday', '10:00:00', '11:30:00', 'LH-202'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 3, 'monday', '11:00:00', '12:00:00', 'LH-105'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 3, 'thursday', '11:00:00', '12:00:00', 'LH-105'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 4, 'tuesday', '14:00:00', '15:00:00', 'LH-401'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 4, 'friday', '14:00:00', '15:00:00', 'LH-401'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 5, 'wednesday', '14:00:00', '15:30:00', 'LH-303'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 5, 'friday', '11:00:00', '12:00:00', 'LH-303');

-- ============================================================
-- MENTORS
-- ============================================================
INSERT INTO mentors (user_id, expertise, bio, company, years_experience, rating, total_sessions, available_slots) VALUES
('c9d0e1f2-a3b4-5678-cdef-789012345678', '["system-design", "distributed-systems", "golang", "aws", "microservices"]', 'Principal Engineer at Google with 12+ years building large-scale distributed systems. Previously at Amazon and Microsoft. IIT Bombay alum passionate about mentoring the next generation.', 'Google', 12, 4.85, 156, '[{"day": "saturday", "start": "10:00", "end": "12:00"}, {"day": "sunday", "start": "15:00", "end": "17:00"}, {"day": "wednesday", "start": "19:00", "end": "21:00"}]'),
('d0e1f2a3-b4c5-6789-defa-890123456789', '["machine-learning", "deep-learning", "mlops", "computer-vision", "research"]', 'Senior ML Researcher at DeepMind. PhD from IIT Delhi in Computer Vision. Published 20+ papers in top conferences. Love helping students navigate the world of AI research.', 'DeepMind', 8, 4.92, 89, '[{"day": "saturday", "start": "14:00", "end": "16:00"}, {"day": "tuesday", "start": "20:00", "end": "21:30"}]');

-- ============================================================
-- MENTOR SESSIONS (Sample bookings)
-- ============================================================
INSERT INTO mentor_sessions (mentor_id, mentee_id, scheduled_at, duration_minutes, topic, status, meeting_link) VALUES
(1, 'b2c3d4e5-f6a7-8901-bcde-f12345678901', '2026-06-20 10:00:00', 45, 'System Design Interview Prep - Designing a URL Shortener', 'confirmed', 'https://meet.google.com/abc-defg-hij'),
(2, 'f6a7b8c9-d0e1-2345-fabc-456789012345', '2026-06-21 14:00:00', 60, 'Getting started with ML Research - Paper Reading Strategies', 'confirmed', 'https://meet.google.com/klm-nopq-rst'),
(1, 'd4e5f6a7-b8c9-0123-defa-234567890123', '2026-06-18 19:00:00', 30, 'AWS Architecture Review for Final Year Project', 'completed', 'https://meet.google.com/uvw-xyz-123');

-- ============================================================
-- QA POSTS & ANSWERS
-- ============================================================
INSERT INTO qa_posts (user_id, question_text) VALUES
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 'What is the difference between BFS and DFS? When should I use one over the other in competitive programming?'),
('c3d4e5f6-a7b8-9012-cdef-123456789012', 'Can someone explain how the attention mechanism works in transformers? I am confused about Q, K, V matrices.'),
('d4e5f6a7-b8c9-0123-defa-234567890123', 'What are the best practices for designing RESTful APIs? Should I use PUT or PATCH for partial updates?'),
('f6a7b8c9-d0e1-2345-fabc-456789012345', 'How do you handle class imbalance in machine learning datasets? Which techniques work best for tabular data?');

INSERT INTO qa_answers (post_id, user_id, answer_text, upvotes) VALUES
(1, 'd4e5f6a7-b8c9-0123-defa-234567890123', 'BFS explores level by level (uses queue), DFS goes deep first (uses stack/recursion). Use BFS for shortest path in unweighted graphs. Use DFS for topological sort, cycle detection, and when memory is constrained (DFS uses O(h) space vs BFS O(w)).', 12),
(1, 'b8c9d0e1-f2a3-4567-bcde-678901234567', 'Adding to the above: BFS is also better for finding connected components at a specific distance. DFS is preferred in competitive programming for problems involving backtracking or exploring all paths.', 5),
(2, 'b2c3d4e5-f6a7-8901-bcde-f12345678901', 'Think of it like a database query. Q (Query) = what you are looking for. K (Key) = index/label of each item. V (Value) = actual content. Attention(Q,K,V) = softmax(QK^T/sqrt(d_k))V. The softmax gives you weights showing how much attention to pay to each value.', 18),
(3, 'b8c9d0e1-f2a3-4567-bcde-678901234567', 'Use PUT for full replacement, PATCH for partial updates. Best practices: use nouns not verbs in URLs, version your API (v1/v2), use proper HTTP status codes, implement pagination for lists, and always validate input.', 8);

-- ============================================================
-- MARKS (Sample marks for John Doe)
-- ============================================================
INSERT INTO marks (user_id, subject_id, exam_type, marks_obtained, max_marks) VALUES
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 1, 'mid-term', 82.50, 100.00),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 1, 'assignment', 45.00, 50.00),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 2, 'mid-term', 78.00, 100.00),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 2, 'quiz', 18.00, 20.00),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 2, 'assignment', 42.00, 50.00),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 3, 'mid-term', 91.00, 100.00),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 3, 'lab', 28.00, 30.00),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 4, 'mid-term', 72.00, 100.00),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 4, 'quiz', 15.00, 20.00),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 5, 'mid-term', 85.00, 100.00),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 5, 'lab', 27.00, 30.00),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 5, 'assignment', 48.00, 50.00);

-- ============================================================
-- ALERTS (Sample alerts for John Doe)
-- ============================================================
INSERT INTO alerts (user_id, type, message, is_read) VALUES
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 'attendance_warning', 'Your attendance in Machine Learning (CS301) has dropped to 66.7%. Minimum required is 75%.', FALSE),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 'job_deadline', 'Application deadline for "ML Engineer Intern" at Amazon is in 3 days (June 19, 2026).', FALSE),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 'mentor_reminder', 'Your mentorship session with Raj Patel is scheduled for June 20 at 10:00 AM. Topic: System Design Interview Prep.', FALSE),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 'marks_published', 'Mid-term marks for Database Management Systems (CS202) have been published. You scored 91/100.', TRUE),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 'quiz_due', 'You have 3 flashcards due for review in Data Structures & Algorithms.', FALSE);

-- ============================================================
-- APPLICATIONS (Sample job applications)
-- ============================================================
INSERT INTO applications (user_id, job_id, status, notes, applied_at) VALUES
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 1, 'applied', 'Applied through campus placement portal', '2026-06-05 14:30:00'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 3, 'interviewing', 'Cleared online assessment. Technical interview scheduled for June 22.', '2026-06-07 10:00:00'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 9, 'saved', NULL, NULL),
('d4e5f6a7-b8c9-0123-defa-234567890123', 4, 'offered', 'Received offer letter. Package: 24 LPA', '2026-06-01 09:00:00'),
('d4e5f6a7-b8c9-0123-defa-234567890123', 10, 'applied', 'Referred by Raj mentor', '2026-06-11 16:00:00'),
('c3d4e5f6-a7b8-9012-cdef-123456789012', 11, 'interviewing', 'Technical round cleared. HR round pending.', '2026-06-05 11:00:00'),
('f6a7b8c9-d0e1-2345-fabc-456789012345', 3, 'applied', NULL, '2026-06-10 13:00:00'),
('f6a7b8c9-d0e1-2345-fabc-456789012345', 5, 'applied', 'Strong match with data analytics skills', '2026-06-12 09:30:00');
