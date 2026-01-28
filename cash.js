const UI = {
    slider: document.getElementById('loanSlider'),
    loanDisplay: document.getElementById('loanDisplay'),
    repaymentDisplay: document.getElementById('repaymentDisplay'),
    form: document.getElementById('loanForm'),
    btnSubmit: document.querySelector('#loanForm button[type="submit"]'),
    steps: document.querySelectorAll('.step-content'),
    dots: document.querySelectorAll('.step-item'),
    containers: {
        form: document.getElementById('applicationFormContainer'),
        success: document.getElementById('successMessage')
    }
};

// --- CALCULATOR ---
const updateCalculator = () => {
    const amount = parseInt(UI.slider.value) || 1000;
    const total = amount + amount * 0.20 + 65;
    UI.loanDisplay.innerText = `R${amount}`;
    UI.repaymentDisplay.innerText = `R${total.toFixed(2)}`;
};
if (UI.slider) UI.slider.addEventListener('input', updateCalculator);

// --- STEPPER ---
window.nextStep = (targetStep) => {
    const currentStepActive = document.querySelector('.step-content.active');
    const currentStepNum = parseInt(currentStepActive.id.replace('step', ''));

    if (targetStep > currentStepNum) {
        const inputs = currentStepActive.querySelectorAll('input[required]');
        let isStepValid = true;
        let errorMessage = "";

        inputs.forEach(input => {
            const val = input.value.trim();
            let inputError = false;

            if (input.type === 'checkbox' && !input.checked) inputError = true;
            else if (val === '') inputError = true;

            if (input.type === 'email' && val && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
                inputError = true; errorMessage = "Invalid Email format.";
            }
            if (input.type === 'tel' && val && !/^0\d{9}$/.test(val)) {
                inputError = true; errorMessage = "SA Phone must be 10 digits starting with 0.";
            }

            if (inputError) input.classList.add('border-red-500', 'animate-pulse');
            else input.classList.remove('border-red-500', 'animate-pulse');

            if (inputError) isStepValid = false;
        });

        if (!isStepValid) { if (errorMessage) alert(`❌ ${errorMessage}`); return; }
    }

    // Show next step
    UI.steps.forEach(s => s.classList.remove('active'));
    UI.dots.forEach((dot, idx) => dot.classList.toggle('active', idx < targetStep));
    const nextStepEl = document.getElementById(`step${targetStep}`);
    if (nextStepEl) nextStepEl.classList.add('active');
    const portal = document.getElementById('portal');
    if (portal) portal.scrollIntoView({ behavior: 'smooth' });
};

// --- FILE VALIDATION ---
window.updateFileName = (input, labelId) => {
    const label = document.getElementById(labelId);
    const file = input.files[0];
    if (!file) return;

    const allowedExtensions = /(\.pdf|\.jpg|\.jpeg|\.png|\.webp)$/i;
    if (!allowedExtensions.exec(file.name)) { alert('❌ Only PDF or Images allowed'); input.value = ''; label.innerText = "Select a valid document"; return; }
    if (file.size > 5 * 1024 * 1024) { alert('❌ Max file size is 5MB'); input.value = ''; return; }

    label.innerText = `📄 ${file.name.substring(0, 20)}...`;
    label.classList.add('text-[#BFA05A]', 'font-bold');
};

// --- FORM SUBMISSION ---
UI.form.addEventListener('submit', async (e) => {
    e.preventDefault();
    UI.btnSubmit.innerText = "UPLOADING TO VAULT...";
    UI.btnSubmit.disabled = true;

    const formData = new FormData(UI.form);
    formData.append('loanAmount', UI.slider.value);

    try {
        const res = await fetch('/apply', { method: 'POST', body: formData });
        if (!res.ok) throw new Error('Could not reach the Vault.');

        UI.containers.form.classList.add('hidden');
        UI.containers.success.classList.remove('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
        alert(`⚠️ Connection Error: ${err.message}`);
        UI.btnSubmit.innerText = "SUBMIT APPLICATION";
        UI.btnSubmit.disabled = false;
    }
});

// --- ADMIN PORTAL ---
window.openAdminPortal = () => {
    const key = prompt("Enter Vault Key:");
    if (key === "Krayolin@2026") window.location.href = `/admin?pass=${encodeURIComponent(key)}`;
    else if (key !== null) alert("❌ Access Denied.");
};

// Initialize
updateCalculator();
