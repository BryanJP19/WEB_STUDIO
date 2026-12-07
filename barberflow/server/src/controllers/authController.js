import * as auth from '../services/authService.js';

export const login = async (req, res) => res.json(await auth.login(req.body.email, req.body.password));
export const me = async (req, res) => res.json(await auth.me(req.user.id));
