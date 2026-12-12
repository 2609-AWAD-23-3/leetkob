import { ChevronLeft } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/ui/button';

export function DetailBack({ fallback }: { fallback: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  const icon = <ChevronLeft className="icon" aria-hidden />;

  return location.state?.taDetail === true ? (
    <Button
      size="sm"
      variant="outline"
      icon={icon}
      onClick={() => void navigate(-1)}
    >
      Quay lại
    </Button>
  ) : (
    <Button asChild size="sm" variant="outline" icon={icon}>
      <Link to={fallback} replace>
        Quay lại
      </Link>
    </Button>
  );
}
