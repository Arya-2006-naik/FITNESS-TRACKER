// get logged in user's info 

export const getMe = (token) => {
  return fetch('/api/user/me', {
    headers: {
      'Content-Type': 'application/json',
      authorization: `Bearer ${token}`,
    },
  });
};

export const createUser = (userData) => {
  return fetch("/api/user", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(userData),
  });
};

export const loginUser = (userData) => {
  return fetch("/api/user/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(userData),
  });
};

// Activity endpoints
export const getTodayActivity = (token) => {
  return fetch('/api/activity/today', {
    headers: {
      'Content-Type': 'application/json',
      authorization: `Bearer ${token}`,
    },
  });
};

export const upsertActivity = (data, token) => {
  return fetch('/api/activity', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });
};

export const getActivityRange = (from, to, token) => {
  const params = new URLSearchParams({ from, to });
  return fetch(`/api/activity/range?${params.toString()}`, {
    headers: {
      'Content-Type': 'application/json',
      authorization: `Bearer ${token}`,
    },
  });
};

// Google Fit helpers
export const getFitAuthUrl = (token) => {
  return fetch('/api/fit/auth-url', {
    headers: {
      authorization: `Bearer ${token}`,
    },
  });
};

export const fitSync = (from, to, token) => {
  const params = new URLSearchParams({ from, to });
  return fetch(`/api/fit/sync?${params.toString()}`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
    },
  });
};

// Goal & Diet Plan
export const upsertGoal = (payload, token) => {
  return fetch('/api/goal', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
};

export const getCurrentGoal = (token) => {
  return fetch('/api/goal/current', {
    headers: {
      authorization: `Bearer ${token}`,
    },
  });
};

export const getDietPlan = (token) => {
  return fetch('/api/goal/diet-plan', {
    headers: {
      authorization: `Bearer ${token}`,
    },
  });
};

export const createCardio = (cardioData, token) => {
  return fetch("/api/exercise/cardio", {
    method: "POST",
    headers: {
      'Content-Type': 'application/json',
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(cardioData)
  })
}

export const createResistance = (resistanceData, token) => {
  return fetch("/api/exercise/resistance", {
    method: "POST",
    headers: {
      'Content-Type': 'application/json',
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(resistanceData)
  })
}

export const getCardioById = (cardioId, token) => {
  return fetch(`/api/exercise/cardio/${cardioId}`, {
    headers: {
      'Content-Type': 'application/json',
      authorization: `Bearer ${token}`,
    }
  })
}

export const getResistanceById = (resistanceId, token) => {
  return fetch(`/api/exercise/resistance/${resistanceId}`, {
    headers: {
      'Content-Type': 'application/json',
      authorization: `Bearer ${token}`,
    }
  })
}

export const deleteCardio = (cardioId, token) => {
  return fetch(`/api/exercise/cardio/${cardioId}`, {
    method: "DELETE",
    headers: {
      authorization: `Bearer ${token}`,
    }
  })
}

export const deleteResistance = (resistanceId, token) => {
  return fetch(`/api/exercise/resistance/${resistanceId}`, {
    method: "DELETE",
    headers: {
      authorization: `Bearer ${token}`,
    }
  })
}