export const environment = {
  production: false,
  googleMapsApiKey: 'AIzaSyDyUQokHyUmfa9Ni-PZr7VvKanZdY-1hOw',
  apiUrl: 'http://localhost:8081/api',
  auth: {
    endpoint: '/auth',
    signin: '/signin',
    signup: '/signup',
    refresh: '/refresh',
    verify: '/verify-admin'
  },
  users: {
    endpoint: '/users',
    all: '/all',
    create: '',
    update: '',
    delete: '',
    status: '/status'
  },
  places: {
    endpoint: '/places',
    all: '',
    create: '',
    update: '',
    delete: ''
  },
  ai: {
    endpoint: '/ai'
  },
  moroccoAi: {
    endpoint: '/morocco-ai'
  }
};
