import express from 'express';
import cors from 'cors';
import { createClient } from '@supabase/supabase-js'; 
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';

dotenv.config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

const app = express();
app.use(cors());
app.use(express.json());

app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}]  ${req.method} ${req.url}`);
  if (req.body && Object.keys(req.body).length > 0) {
    console.log("Données reçues :", JSON.stringify(req.body, null, 2));
  }
  next();
});

// Test de connexion silencieux en interrogeant la table Login
supabase.from('Login').select('id').limit(1)
  .then(() => console.log('Connecté à Supabase avec succès via HTTP/443 !'))
  .catch(e => console.error('Erreur Supabase :', e.message));
//login
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  console.log('Tentative login pour :', email);
  try {
    
    
    // 1. On récupère TOUS les utilisateurs pour inspecter le contenu dans la console
    const { data: tousLesUsers, error: errGlobale } = await supabase
      .from('Login')
      .select('*');
      
   

    // 2. On fait notre recherche ciblée
    const { data: user, error } = await supabase
      .from('Login')
      .select('*')
      .eq('email', email.toLowerCase().trim())
      .maybeSingle(); 


    if (error || errGlobale) throw (error || errGlobale);

    if (!user) {
      return res.status(401).json({ success: false, message: "Utilisateur non trouvé" });
    }

    console.log('Hash DB :', user.password);
    const passwordValide = bcrypt.compareSync(password, user.password);
    console.log('Password valide :', passwordValide);

    if (!passwordValide) {
      return res.status(401).json({ success: false, message: "Mot de passe incorrect" });
    }

    return res.status(200).json({
      success: true,
      message: "Connexion réussie !",
      user: { id: user.id, username: user.username, email: user.email }
    });

  } catch (err) {
    console.error("Erreur Login :", err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});


//ajout utilisateur
app.post('/api/utilisateurs', async (req, res) => {
  const { username, email, password } = req.body;
  try {
    console.log(`Création de l'utilisateur ${username}...`);
    
    // On hash le mot de passe 
    const salt = bcrypt.genSaltSync(10);
    const hashedPassword = bcrypt.hashSync(password, salt);

    const { data, error } = await supabase
      .from('Login')
      .insert([{ 
        username, 
        email: email.toLowerCase().trim(), 
        password: hashedPassword 
      }])
      .select();

    if (error) throw error;
    
    console.log("Utilisateur créé!");
    return res.status(201).json({ success: true, user: data[0] });
  } catch (err) {
    console.error("Erreur Inscription", err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

//get utilisateurs
app.get('/api/utisateur', async (req, res) => {
  try {
    console.log("Récupération de tous les utilisateurs de la table Login...");
    const { data: users, error } = await supabase
      .from('Login')
      .select('*');

    if (error) throw error;

    return res.json({ success: true, count: users.length, users });
  } catch (err) {
    console.error("🔥 Erreur Liste Test :", err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});
// get enseignant
app.get('/api/enseignants', async (req, res) => {
  try {
    const { data: liste, error } = await supabase
      .from('Enseignant')
      .select('*');

    if (error) throw error;

    const enseignants = liste.map(e => ({
      ...e, prestation: e.tauxHoraire * e.nombreHeure
    }));
    const prestations = enseignants.map(e => e.prestation);
    
    return res.json({
      enseignants,
      stats: {
        totale: prestations.reduce((a, b) => a + b, 0),
        minimale: prestations.length > 0 ? Math.min(...prestations) : 0,
        maximale: prestations.length > 0 ? Math.max(...prestations) : 0
      }
    });
  } catch (err) {
    console.error("🔥 Erreur GET Enseignants :", err.message);
    return res.status(500).json({ error: err.message });
  }
});

// ==========================================
// ➕ ROUTE : AJOUTER UN ENSEIGNANT (POST)
// ==========================================
app.post('/api/enseignants', async (req, res) => {
  const { matricule, nom, tauxHoraire, nombreHeure } = req.body;
  try {
    const { data, error } = await supabase
      .from('Enseignant')
      .insert([{ 
        matricule, 
        nom, 
        tauxHoraire: parseFloat(tauxHoraire), 
        nombreHeure: parseInt(nombreHeure) 
      }])
      .select();

    if (error) throw error;
    return res.status(201).json(data[0]);
  } catch (err) {
    console.error("🔥 Erreur POST Enseignant :", err.message);
    return res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 🔄 ROUTE : MODIFIER UN ENSEIGNANT (PUT)
// ==========================================
app.put('/api/enseignants/:id', async (req, res) => {
  const { matricule, nom, tauxHoraire, nombreHeure } = req.body;
  try {
    const { data, error } = await supabase
      .from('Enseignant')
      .update({ 
        matricule, 
        nom, 
        tauxHoraire: parseFloat(tauxHoraire), 
        nombreHeure: parseInt(nombreHeure) 
      })
      .eq('id', parseInt(req.params.id))
      .select();

    if (error) throw error;
    return res.json(data[0]);
  } catch (err) {
    console.error("🔥 Erreur PUT Enseignant :", err.message);
    return res.status(500).json({ error: err.message });
  }
});

// ==========================================
// ❌ ROUTE : SUPPRIMER UN ENSEIGNANT (DELETE)
// ==========================================
app.delete('/api/enseignants/:id', async (req, res) => {
  try {
    const { error } = await supabase
      .from('Enseignant')
      .delete()
      .eq('id', parseInt(req.params.id));

    if (error) throw error;
    return res.json({ message: 'Enseignant supprimé avec succès !' });
  } catch (err) {
    console.error("🔥 Erreur DELETE Enseignant :", err.message);
    return res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', () => console.log(`Serveur Express en ligne sur le port ${PORT}`));