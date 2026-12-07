import usePeople from './People';
import AddPerson from './AddPerson';
import useAndProcessPhotos from './FetchAndProcessPhotos';
import { useNavigate } from 'react-router-dom';

function NamedPeople({ token }) {
  const navigate = useNavigate();
  const { people: namedPeople, photos } = usePeople(token, true);
  const { photosList } = useAndProcessPhotos(token, photos);

  return (
    <div className="people-section">
      <p>Named people below:</p>
      <table>
        <tbody>
          <tr>
            {photosList?.length ? (
              photosList.map((photo, index) => {
                const person = namedPeople?.[index];
                const currentName =
                  person?.name ??
                  person?.personName ??
                  person?.fullName ??
                  person?.displayName ??
                  person?.person?.name ??
                  null;

                return (
                  <td key={index}>
                    <div
                      className="photo-card"
                      role="button"
                      tabIndex={0}
                      onClick={() => person?.id && navigate(`/people/${person.id}?name=${encodeURIComponent(currentName || '')}`)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          if (person?.id) navigate(`/people/${person.id}?name=${encodeURIComponent(currentName || '')}`);
                        }
                      }}
                    >
                      <img src={photo[1]} alt={`person-${index}`} />
                    </div>
                    {currentName && (
                      <div className="person-name-label">{currentName}</div>
                    )}
                    <AddPerson
                      token={token}
                      personID={person?.id}
                      index={index}
                      text="Change Name"
                    />
                  </td>
                );
              })
            ) : (
              <td>Null photos</td>
            )}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export default NamedPeople;