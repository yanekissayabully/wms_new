import { Link } from 'react-router';
import { Empty } from '../ui/kit';

export default function NotFound() {
  return <Empty title="Страница не найдена" text="Такой страницы в хабе нет." action={<Link to="/" className="btn btn--light">На главную</Link>} />;
}
