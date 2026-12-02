-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Dec 02, 2026 at 03:45 AM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `kniznica_db`
--

-- --------------------------------------------------------

--
-- Table structure for table `knihy`
--

CREATE TABLE `knihy` (
  `id` int(11) NOT NULL,
  `nazov` varchar(255) NOT NULL,
  `autor` varchar(255) NOT NULL,
  `rok` int(11) NOT NULL,
  `cena` decimal(10,2) NOT NULL,
  `pocet_kusov` int(11) NOT NULL DEFAULT 3,
  `kategoria` varchar(50) NOT NULL DEFAULT 'Beletria'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `knihy`
--

INSERT INTO `knihy` (`id`, `nazov`, `autor`, `rok`, `cena`, `pocet_kusov`, `kategoria`) VALUES
(1, 'fdg', 'fg', 1333, 20.00, 3, 'Beletria'),
(2, 'kniha2', 'jasomautor', 2999, 1.00, 2, 'Beletria'),
(3, 'Malý princ', 'Antoine de Saint-Exupéry', 1943, 8.90, 3, 'Beletria'),
(4, '1984', 'George Orwell', 1949, 10.50, 2, 'Sci-Fi'),
(5, 'Na západe nič nové', 'Erich Maria Remarque', 1929, 9.90, 2, 'Beletria');

-- --------------------------------------------------------

--
-- Table structure for table `pouzivatelia`
--

CREATE TABLE `pouzivatelia` (
  `id` int(11) NOT NULL,
  `meno` varchar(100) NOT NULL,
  `email` varchar(150) NOT NULL,
  `heslo_hash` varchar(255) NOT NULL,
  `vytvoreny` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `pouzivatelia`
--

INSERT INTO `pouzivatelia` (`id`, `meno`, `email`, `heslo_hash`, `vytvoreny`) VALUES
(3, 'marek', 'email@email', '$2b$10$jhtwP2dbAB/9UQ6QrfeOaul5lmVf2VR5oew4N/8iC7YN4DHTYwa.u', '2026-12-02 01:27:03');

-- --------------------------------------------------------

--
-- Table structure for table `vypozicky`
--

CREATE TABLE `vypozicky` (
  `id` int(11) NOT NULL,
  `pouzivatel_id` int(11) NOT NULL,
  `kniha_id` int(11) NOT NULL,
  `datum_vypozicky` date NOT NULL,
  `vratena` tinyint(1) NOT NULL DEFAULT 0,
  `poznamka` varchar(200) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `vypozicky`
--

INSERT INTO `vypozicky` (`id`, `pouzivatel_id`, `kniha_id`, `datum_vypozicky`, `vratena`, `poznamka`) VALUES
(3, 3, 2, '2026-12-02', 0, NULL),
(4, 3, 5, '2026-12-02', 0, NULL);

--
-- Indexes for dumped tables
--

--
-- Indexes for table `knihy`
--
ALTER TABLE `knihy`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `pouzivatelia`
--
ALTER TABLE `pouzivatelia`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`);

--
-- Indexes for table `vypozicky`
--
ALTER TABLE `vypozicky`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_vypozicky_pouzivatel` (`pouzivatel_id`),
  ADD KEY `idx_vypozicky_kniha` (`kniha_id`),
  ADD KEY `idx_vypozicky_vratena` (`vratena`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `knihy`
--
ALTER TABLE `knihy`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- AUTO_INCREMENT for table `pouzivatelia`
--
ALTER TABLE `pouzivatelia`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `vypozicky`
--
ALTER TABLE `vypozicky`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
