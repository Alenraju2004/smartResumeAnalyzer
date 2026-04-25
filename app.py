import os
import re
from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
from werkzeug.utils import secure_filename
import spacy
from pdfminer.high_level import extract_text as extract_pdf_text
import docx
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

app = Flask(__name__)
CORS(app)

# Configuration
UPLOAD_FOLDER = 'uploads'
ALLOWED_EXTENSIONS = {'pdf', 'docx'}
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

# Load SpaCy model
try:
    nlp = spacy.load("en_core_web_sm")
except:
    import os
    os.system("python -m spacy download en_core_web_sm")
    nlp = spacy.load("en_core_web_sm")

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def extract_text_from_pdf(file_path):
    return extract_pdf_text(file_path)

def extract_text_from_docx(file_path):
    doc = docx.Document(file_path)
    full_text = []
    for para in doc.paragraphs:
        full_text.append(para.text)
    return '\n'.join(full_text)

def analyze_resume(text):
    # Basic structural checks
    sections = {
        "Experience": r"(experience|work history|employment|professional background)",
        "Education": r"(education|academic background|qualifications)",
        "Skills": r"(skills|technical skills|competencies|technologies)",
        "Projects": r"(projects|personal projects|portfolio)",
        "Contact": r"(contact|phone|email|linkedin|github)"
    }
    
    found_sections = []
    for section, pattern in sections.items():
        if re.search(pattern, text, re.IGNORECASE):
            found_sections.append(section)
            
    # Skill extraction (simplified for this demo)
    common_skills = ["python", "javascript", "react", "node", "flask", "sql", "aws", "docker", "machine learning", "nlp", "java", "c++", "css", "html", "git", "rest api"]
    found_skills = [skill for skill in common_skills if skill.lower() in text.lower()]
    
    # Scoring logic
    score = 0
    suggestions = []
    
    # Section scoring
    score += (len(found_sections) / len(sections)) * 40
    if len(found_sections) < len(sections):
        missing = set(sections.keys()) - set(found_sections)
        suggestions.append(f"Add these missing sections: {', '.join(missing)}")
    
    # Skill scoring
    if len(found_skills) > 5:
        score += 30
    else:
        score += (len(found_skills) / 5) * 30
        suggestions.append("Consider adding more relevant technical skills.")
        
    # Readability/Length check
    word_count = len(text.split())
    if 200 <= word_count <= 800:
        score += 30
    elif word_count < 200:
        score += 15
        suggestions.append("Your resume is quite short. Expand on your experiences.")
    else:
        score += 15
        suggestions.append("Your resume is very long. Try to keep it concise and under 2 pages.")

    return {
        "score": round(score),
        "found_sections": found_sections,
        "found_skills": found_skills,
        "suggestions": suggestions,
        "word_count": word_count
    }

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/analyze', methods=['POST'])
def analyze():
    if 'resume' not in request.files:
        return jsonify({"error": "No resume file uploaded"}), 400
    
    file = request.files['resume']
    job_description = request.form.get('job_description', '')
    
    if file.filename == '':
        return jsonify({"error": "No selected file"}), 400
    
    if file and allowed_file(file.filename):
        filename = secure_filename(file.filename)
        file_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(file_path)
        
        try:
            # Extract text
            if filename.endswith('.pdf'):
                text = extract_text_from_pdf(file_path)
            else:
                text = extract_text_from_docx(file_path)
            
            # Analyze resume
            analysis = analyze_resume(text)
            
            # Job match if JD provided
            match_score = 0
            if job_description:
                tfidf = TfidfVectorizer().fit_transform([text, job_description])
                match_score = cosine_similarity(tfidf[0:1], tfidf[1:2])[0][0] * 100
            
            analysis["match_score"] = round(match_score)
            return jsonify(analysis)
            
        except Exception as e:
            return jsonify({"error": str(e)}), 500
        finally:
            if os.path.exists(file_path):
                os.remove(file_path)
                
    return jsonify({"error": "Invalid file type"}), 400

if __name__ == '__main__':
    if not os.path.exists(UPLOAD_FOLDER):
        os.makedirs(UPLOAD_FOLDER)
    app.run(debug=True)
