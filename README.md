# ClassConnect

A simple classroom management system with Chat and Notice Board.

## How to Run Manually

### Option 1: Double-click script (Windows)
1.  Open the folder `ClassConnect` in your file explorer.
2.  Double-click on **`run.bat`**.
3.  A terminal window will open and start the server.
4.  It will tell you the URL (usually `http://localhost:8080`).

### Option 2: Command Line
1.  Open Command Prompt or PowerShell in this folder.
2.  Run this command:
    ```bash
    npx -y http-server -p 8081
    ```
3.  Open your browser to `http://localhost:8081/dashboard.html`

## Features
-   **Class Chat**: Global chat for all students and teachers.
-   **Notice Board**: Teachers can post notices with PDF attachments. Students can view and download.
