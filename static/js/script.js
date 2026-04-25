document.addEventListener('DOMContentLoaded', () => {
    const dropZone = document.getElementById('drop-zone');
    const resumeInput = document.getElementById('resume-input');
    const filePreview = document.getElementById('file-preview');
    const filenameDisplay = document.getElementById('filename-display');
    const removeFileBtn = document.getElementById('remove-file');
    const analyzeBtn = document.getElementById('analyze-btn');
    const jdInput = document.getElementById('jd-input');
    const resultsSection = document.getElementById('results-section');
    const loader = document.getElementById('loader');
    
    // Results elements
    const atsScoreText = document.getElementById('ats-score');
    const scoreFill = document.getElementById('score-fill');
    const matchBarFill = document.getElementById('match-bar-fill');
    const matchText = document.getElementById('match-text');
    const skillsList = document.getElementById('skills-list');
    const suggestionsList = document.getElementById('suggestions-list');

    let selectedFile = null;

    // Handle Drop Zone clicks
    dropZone.addEventListener('click', () => resumeInput.click());

    // Handle Drag & Drop
    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('drag-over');
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('drag-over');
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('drag-over');
        if (e.dataTransfer.files.length) {
            handleFileSelect(e.dataTransfer.files[0]);
        }
    });

    // Handle File Input change
    resumeInput.addEventListener('change', (e) => {
        if (e.target.files.length) {
            handleFileSelect(e.target.files[0]);
        }
    });

    function handleFileSelect(file) {
        const ext = file.name.split('.').pop().lowerCase;
        if (['pdf', 'docx'].includes(file.name.split('.').pop().toLowerCase())) {
            selectedFile = file;
            filenameDisplay.textContent = file.name;
            filePreview.classList.remove('hidden');
            dropZone.classList.add('hidden');
        } else {
            alert('Please upload a PDF or DOCX file.');
        }
    }

    // Remove file
    removeFileBtn.addEventListener('click', () => {
        selectedFile = null;
        resumeInput.value = '';
        filePreview.classList.add('hidden');
        dropZone.classList.remove('hidden');
    });

    // Analyze Button click
    analyzeBtn.addEventListener('click', async () => {
        if (!selectedFile) {
            alert('Please select a resume file first.');
            return;
        }

        const formData = new FormData();
        formData.append('resume', selectedFile);
        formData.append('job_description', jdInput.value);

        loader.classList.remove('hidden');
        resultsSection.classList.add('hidden');

        try {
            const response = await fetch('/analyze', {
                method: 'POST',
                body: formData
            });

            const data = await response.json();

            if (data.error) {
                alert(data.error);
            } else {
                displayResults(data);
            }
        } catch (error) {
            console.error('Error:', error);
            alert('An error occurred during analysis.');
        } finally {
            loader.classList.add('hidden');
        }
    });

    function displayResults(data) {
        resultsSection.classList.remove('hidden');
        
        // Animate ATS Score
        animateValue(atsScoreText, 0, data.score, 1000);
        const dashArray = `${data.score}, 100`;
        scoreFill.setAttribute('stroke-dasharray', dashArray);

        // Update Match Score
        if (jdInput.value.trim() !== '') {
            matchBarFill.style.width = `${data.match_score}%`;
            matchText.textContent = `Your resume matches ${data.match_score}% of the job description.`;
        } else {
            matchBarFill.style.width = '0%';
            matchText.textContent = 'Enter a Job Description to see your match score.';
        }

        // Update Skills
        skillsList.innerHTML = '';
        if (data.found_skills.length > 0) {
            data.found_skills.forEach(skill => {
                const tag = document.createElement('span');
                tag.className = 'tag';
                tag.textContent = skill;
                skillsList.appendChild(tag);
            });
        } else {
            skillsList.innerHTML = '<p class="file-info">No specific skills detected.</p>';
        }

        // Update Suggestions
        suggestionsList.innerHTML = '';
        if (data.suggestions.length > 0) {
            data.suggestions.forEach(suggestion => {
                const li = document.createElement('li');
                li.textContent = suggestion;
                suggestionsList.appendChild(li);
            });
        } else {
            const li = document.createElement('li');
            li.textContent = "Your resume looks great! Keep up the good work.";
            suggestionsList.appendChild(li);
        }

        // Scroll to results
        resultsSection.scrollIntoView({ behavior: 'smooth' });
    }

    function animateValue(obj, start, end, duration) {
        let startTimestamp = null;
        const step = (timestamp) => {
            if (!startTimestamp) startTimestamp = timestamp;
            const progress = Math.min((timestamp - startTimestamp) / duration, 1);
            obj.innerHTML = Math.floor(progress * (end - start) + start);
            if (progress < 1) {
                window.requestAnimationFrame(step);
            }
        };
        window.requestAnimationFrame(step);
    }
});
