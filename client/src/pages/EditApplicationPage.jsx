import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import ApplicationForm from '../components/ApplicationForm';
import Spinner from '../components/Spinner';
import Alert from '../components/Alert';

export default function EditApplicationPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [application, setApplication] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getApplication(id).then(setApplication).catch((err) => setError(err.message));
  }, [id]);

  const handleSubmit = async (values) => {
    await api.updateApplication(id, values);
    navigate('/applications');
  };

  if (error) {
    return (
      <>
        <Alert>{error}</Alert>
        <Link to="/applications">← Back to applications</Link>
      </>
    );
  }
  if (!application) return <Spinner />;

  return (
    <>
      <div className="page-head">
        <h1>Edit: {application.company}</h1>
        <Link to="/applications" className="btn btn-ghost">Cancel</Link>
      </div>
      <ApplicationForm initial={application} submitLabel="Save changes" onSubmit={handleSubmit} />
    </>
  );
}
