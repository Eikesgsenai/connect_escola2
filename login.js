// login.js
document.addEventListener('DOMContentLoaded', () => {

    // Elementos do DOM
    const loginForm = document.getElementById('login-form');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const nameInput = document.getElementById('register-name'); // Novo
    const fieldNome = document.getElementById('field-nome'); // Container do nome

    const showPasswordCheckbox = document.getElementById('show-password');
    const loginError = document.getElementById('login-error');

    const submitBtn = document.getElementById('submit-btn');
    const toggleBtn = document.getElementById('toggle-mode-btn');
    const formTitle = document.getElementById('form-title');

    // Estado: false = Login, true = Cadastro
    let isRegisterMode = false;

    // 1. Alternar entre Login e Cadastro
    if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
            isRegisterMode = !isRegisterMode;
            loginError.style.display = 'none'; // Limpa erros

            if (isRegisterMode) {
                // Modo Cadastro
                fieldNome.style.display = 'block';
                nameInput.required = true;
                submitBtn.textContent = 'Confirmar Cadastro';
                submitBtn.classList.remove('button-primary');
                submitBtn.classList.add('button-success');
                toggleBtn.textContent = 'Já tenho conta (Voltar)';
                formTitle.textContent = 'Nova Conta';
            } else {
                // Modo Login
                fieldNome.style.display = 'none';
                nameInput.required = false;
                submitBtn.textContent = 'Entrar';
                submitBtn.classList.remove('button-success');
                submitBtn.classList.add('button-primary');
                toggleBtn.textContent = 'Criar conta';
                formTitle.textContent = 'Connect Escola';
            }
        });
    }

    // 2. Mostrar/Ocultar Senha
    if (showPasswordCheckbox) {
        showPasswordCheckbox.addEventListener('change', function() {
            passwordInput.type = this.checked ? 'text' : 'password';
        });
    }

    // 3. Envio do Formulário
    if (loginForm) {
        loginForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            loginError.style.display = 'none';
            submitBtn.disabled = true;

            const email = emailInput.value;
            const senha = passwordInput.value;

            try {
                if (isRegisterMode) {
                    await handleRegister(nameInput.value, email, senha);
                } else {
                    await handleLogin(email, senha);
                }
            } catch (error) {
                console.error(error);
                loginError.textContent = error.message || 'Erro de conexão.';
                loginError.style.display = 'block';
            } finally {
                submitBtn.disabled = false;
            }
        });
    }

    // --- FUNÇÕES AUXILIARES ---

    async function handleLogin(email, senha) {
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, senha }),
        });

        if (response.ok) {
            const data = await response.json();
            localStorage.setItem('authToken', data.token);
            localStorage.setItem('userRole', data.role);
            window.location.href = '/app.html';
        } else {
            const errorText = await response.text();
            // Tenta parsear JSON caso o erro venha formatado
            try {
                const errObj = JSON.parse(errorText);
                throw new Error(errObj.message || 'Login falhou.');
            } catch (e) {
                throw new Error(errorText || 'Login falhou.');
            }
        }
    }

    async function handleRegister(nome, email, senha) {
        // Mude localhost:8080 para a porta onde seu servidor Java/Node está rodando
        const REGISTER_URL = 'http://localhost:8080/api/auth/register';

        const userData = {
            nome: nome,
            email: email,
            senha: senha,
            role: 'ALUNO'
        };

        const response = await fetch(REGISTER_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(userData),
        });

        if (response.ok) {
            alert('Cadastro realizado com sucesso! Faça login para continuar.');
            // Volta para tela de login automaticamente
            toggleBtn.click();
        } else {
            const errorText = await response.text();
            try {
                const errObj = JSON.parse(errorText);
                throw new Error(errObj.message || 'Erro ao cadastrar.');
            } catch (e) {
                throw new Error(errorText || 'Erro ao cadastrar.');
            }
        }
    }
});Fh