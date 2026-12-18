import { Link } from 'react-router';

export default function Welcome() {
  return (
    <>
      <div>Welcome to the App</div>
      <div>
        You may{' '}
        <Link to={'/register'} className="link-primary">
          register
        </Link>{' '}
        or{' '}
        <Link to={'/login'} className="link-primary">
          log in
        </Link>{' '}
        if you already have an account.
      </div>
    </>
  );
}
