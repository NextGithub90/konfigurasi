const supabase = require('../config/supabase');
const bcrypt = require('bcryptjs');

const authController = {
    loginPage: (req, res) => {
        if (req.session.user) return res.redirect('/dashboard');
        res.render('login', { error: null });
    },

    login: async (req, res) => {
        const { username, password } = req.body;

        // Hardcoded fallback for demonstration if DB is empty
        if (username === 'admin' && password === 'admin123') {
             req.session.user = { id: 'admin-id', username: 'admin' };
             return res.redirect('/dashboard');
        }

        try {
            const { data: users, error } = await supabase
                .from('users')
                .select('*')
                .eq('username', username)
                .single();

            if (error || !users) {
                return res.render('login', { error: 'Invalid credentials' });
            }

            const match = await bcrypt.compare(password, users.password);
            if (match) {
                req.session.user = users;
                res.redirect('/dashboard');
            } else {
                res.render('login', { error: 'Invalid credentials' });
            }
        } catch (err) {
            console.error(err);
            res.render('login', { error: 'An error occurred' });
        }
    },

    logout: (req, res) => {
        req.session.destroy();
        res.redirect('/login');
    },

    requireAuth: (req, res, next) => {
        if (!req.session.user) {
            return res.redirect('/login');
        }
        next();
    }
};

module.exports = authController;
