-- Create Users Table
CREATE TABLE Users (
    uid VARCHAR(255) PRIMARY KEY,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    ec_number VARCHAR(255) DEFAULT 'no ec.number',
    role ENUM('Admin', 'Member') DEFAULT 'Member',
    phone_number VARCHAR(50),
    joined_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create Funds Table (The Three Pots)
CREATE TABLE Funds (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name ENUM('Emergency', 'Education', 'Investment') NOT NULL,
    current_balance DECIMAL(10, 2) DEFAULT 0.00,
    description TEXT,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Create Transactions Table (Master Ledger)
CREATE TABLE Transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_uid VARCHAR(255) NOT NULL,
    fund_id INT NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    type ENUM('Deposit', 'Withdrawal') NOT NULL,
    transaction_date DATE NOT NULL,
    reference VARCHAR(255) DEFAULT 'no reference',
    proof_of_payment_url TEXT DEFAULT 'no proof of payment',
    FOREIGN KEY (user_uid) REFERENCES Users(uid),
    FOREIGN KEY (fund_id) REFERENCES Funds(id)
);

-- Insert the initial 3 pots
INSERT INTO Funds (name, description) VALUES 
('Emergency', 'Welfare and crisis relief'),
('Education', 'School fees and grants'),
('Investment', 'Income-generating projects');