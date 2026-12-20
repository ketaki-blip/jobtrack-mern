import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import ApplicationForm from '../components/ApplicationForm';

export default function NewApplicationPage() {
  const navigate = useNavigate();

  const handleSubmit = async (values) => {
    await api.createApplication(values);
    navigate('/applications');
  };

  return (
    <>
      <div className="page-head">
        <h1>Add application</h1>
        <Link to="/applications" className="btn btn-ghost">Cancel</Link>
      </div>
      <ApplicationForm submitLabel="Save application" onSubmit={handleSubmit} />
    </>
  );
}
